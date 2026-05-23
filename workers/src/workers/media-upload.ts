import type { Env } from '../types';
import { createCORSHeaders } from '../utils';

interface B2Credentials {
  appKeyId: string;
  appKey: string;
  bucketId: string;
  bucketName: string;
  uploadUrl: string;
  authToken: string;
}

let cachedB2Creds: B2Credentials | null = null;
let credsCacheTime = 0;

async function getB2Credentials(env: Env): Promise<B2Credentials> {
  // Use cached credentials if fresh (< 1 hour)
  if (cachedB2Creds && Date.now() - credsCacheTime < 3600000) {
    return cachedB2Creds;
  }

  // Authorize with B2
  const authResponse = await fetch('https://api.backblazeb2.com/b2api/v3/b2_authorize_account', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${btoa(env.B2_KEY_ID + ':' + env.B2_APP_KEY)}`
    }
  });

  if (!authResponse.ok) {
    throw new Error(`B2 auth failed: ${authResponse.status}`);
  }

  const authData: any = await authResponse.json();

  // Get upload URL
  const uploadUrlResponse = await fetch(
    `${authData.apiUrl}/b2api/v3/b2_get_upload_url`,
    {
      method: 'POST',
      headers: {
        'Authorization': authData.authorizationToken,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ bucketId: authData.allowedCapabilities[0] })
    }
  );

  if (!uploadUrlResponse.ok) {
    throw new Error(`Failed to get B2 upload URL: ${uploadUrlResponse.status}`);
  }

  const uploadData: any = await uploadUrlResponse.json();

  cachedB2Creds = {
    appKeyId: env.B2_KEY_ID,
    appKey: env.B2_APP_KEY,
    bucketId: authData.allowedCapabilities[0],
    bucketName: env.B2_BUCKET,
    uploadUrl: uploadData.uploadUrl,
    authToken: uploadData.authorizationToken
  };

  credsCacheTime = Date.now();
  return cachedB2Creds;
}

export async function handleMediaUpload(
  request: Request,
  env: Env
): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...createCORSHeaders() }
    });
  }

  try {
    const fileKey = request.headers.get('X-File-Key');
    const fileName = request.headers.get('X-File-Name') || fileKey;
    const contentType = request.headers.get('Content-Type') || 'application/octet-stream';

    if (!fileKey) {
      return new Response(JSON.stringify({ error: 'Missing X-File-Key header' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Get file body
    const buffer = await request.arrayBuffer();

    // Get B2 credentials and upload
    const b2 = await getB2Credentials(env);

    const uploadResponse = await fetch(b2.uploadUrl, {
      method: 'POST',
      headers: {
        'Authorization': b2.authToken,
        'X-Bz-File-Name': fileKey,
        'X-Bz-Content-Type': contentType,
        'X-Bz-Content-Sha1': await calculateSha1(buffer)
      },
      body: buffer
    });

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      console.error('B2 upload failed:', errorText);
      throw new Error(`B2 upload failed: ${uploadResponse.status}`);
    }

    const uploadData = (await uploadResponse.json()) as Record<string, any>;

    const cdnUrl = `${env.CDN_BASE_URL || 'https://media.sotachat.com'}/${fileKey}`;

    return new Response(JSON.stringify({
      success: true,
      url: cdnUrl,
      file_id: typeof uploadData.fileId === 'string' ? uploadData.fileId : '',
      file_name: typeof uploadData.fileName === 'string' ? uploadData.fileName : '',
      size: typeof uploadData.contentLength === 'number' ? uploadData.contentLength : 0,
      timestamp: new Date().toISOString()
    }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        ...createCORSHeaders()
      }
    });

  } catch (error) {
    console.error('Media upload error:', error);
    return new Response(JSON.stringify({
      success: false,
      error: String(error)
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...createCORSHeaders()
      }
    });
  }
}

async function calculateSha1(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-1', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function invalidateMediaCache(
  request: Request,
  env: Env
): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const { paths } = await request.json() as { paths: string[] };

    if (!Array.isArray(paths)) {
      return new Response(JSON.stringify({ error: 'Invalid paths' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // In a real implementation, this would call Cloudflare Cache API
    // For now, just return success
    console.log('Cache invalidation requested for:', paths);

    return new Response(JSON.stringify({
      success: true,
      invalidated: paths.length,
      message: 'Cache invalidation queued'
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    return new Response(JSON.stringify({
      error: String(error)
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
