import type { Env } from '../types';
import { cacheGet, createCORSHeaders, generateCacheKey, paginate } from '../utils';

export async function handleModelsRequest(
  request: Request,
  env: Env,
  url: URL
): Promise<Response> {
  const category = url.searchParams.get('category') || 'llm';
  const page = parseInt(url.searchParams.get('page') || '0', 10);

  const key = generateCacheKey('models', category);
  
  const cached = await cacheGet(env.KV, key, (data) => JSON.parse(data));

  if (cached) {
    const paginated = paginate(cached.models, page, 10);
    return new Response(JSON.stringify({
      ...paginated,
      cached: true,
      category,
      timestamp: new Date().toISOString()
    }), {
      status: 200,
      headers: {
        ...createCORSHeaders(),
        'X-Cache': 'HIT'
      }
    });
  }

  return new Response(JSON.stringify({
    items: [],
    hasMore: false,
    total: 0,
    page,
    pageSize: 10,
    cached: false,
    error: 'Data not yet available. Try again in a moment.'
  }), {
    status: 200,
    headers: {
      ...createCORSHeaders(),
      'X-Cache': 'MISS'
    }
  });
}

export async function handleNewsRequest(
  request: Request,
  env: Env,
  url: URL
): Promise<Response> {
  const sort = url.searchParams.get('sort') || 'latest';
  const page = parseInt(url.searchParams.get('page') || '0', 10);

  const key = generateCacheKey('news', sort);
  
  const cached = await cacheGet(env.KV, key, (data) => JSON.parse(data));

  if (cached) {
    const paginated = paginate(cached.articles, page, 10);
    return new Response(JSON.stringify({
      ...paginated,
      cached: true,
      sort,
      timestamp: cached.updated_at
    }), {
      status: 200,
      headers: {
        ...createCORSHeaders(),
        'X-Cache': 'HIT'
      }
    });
  }

  return new Response(JSON.stringify({
    items: [],
    hasMore: false,
    total: 0,
    page,
    pageSize: 10,
    cached: false,
    error: 'News not yet available. Try again in a moment.'
  }), {
    status: 200,
    headers: {
      ...createCORSHeaders(),
      'X-Cache': 'MISS'
    }
  });
}

export async function handleFeedRequest(
  request: Request,
  env: Env,
  url: URL,
  userId: string
): Promise<Response> {
  const page = parseInt(url.searchParams.get('page') || '0', 10);

  const key = generateCacheKey('feed', userId, `page${page}`);
  
  const cached = await cacheGet(env.KV, key, (data) => JSON.parse(data));

  if (cached) {
    return new Response(JSON.stringify({
      items: cached,
      page,
      cached: true,
      timestamp: new Date().toISOString()
    }), {
      status: 200,
      headers: {
        ...createCORSHeaders(),
        'X-Cache': 'HIT'
      }
    });
  }

  return new Response(JSON.stringify({
    items: [],
    page,
    cached: false,
    error: 'Feed not yet available. Try again in a moment.'
  }), {
    status: 200,
    headers: {
      ...createCORSHeaders(),
      'X-Cache': 'MISS'
    }
  });
}

export async function handlePapersRequest(
  request: Request,
  env: Env,
  url: URL
): Promise<Response> {
  const tag = url.searchParams.get('tag') || 'cs.AI';
  const page = parseInt(url.searchParams.get('page') || '0', 10);

  const key = generateCacheKey('papers', tag);
  
  const cached = await cacheGet(env.KV, key, (data) => JSON.parse(data));

  if (cached) {
    const paginated = paginate(cached.papers, page, 10);
    return new Response(JSON.stringify({
      ...paginated,
      cached: true,
      tag,
      timestamp: new Date().toISOString()
    }), {
      status: 200,
      headers: {
        ...createCORSHeaders(),
        'X-Cache': 'HIT'
      }
    });
  }

  return new Response(JSON.stringify({
    items: [],
    hasMore: false,
    total: 0,
    page,
    pageSize: 10,
    cached: false,
    error: 'Papers not yet available.'
  }), {
    status: 200,
    headers: {
      ...createCORSHeaders(),
      'X-Cache': 'MISS'
    }
  });
}

export async function handleHealthCheck(env: Env): Promise<Response> {
  try {
    // Simple health check - verify KV is accessible
    const testKey = 'health-check-test';
    await env.KV.put(testKey, JSON.stringify({ timestamp: Date.now() }));
    const test = await env.KV.get(testKey);
    
    if (!test) throw new Error('KV read failed');

    return new Response(JSON.stringify({
      status: 'healthy',
      kv: 'connected',
      timestamp: new Date().toISOString()
    }), {
      status: 200,
      headers: {
        ...createCORSHeaders()
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({
      status: 'unhealthy',
      error: String(error),
      timestamp: new Date().toISOString()
    }), {
      status: 503,
      headers: {
        ...createCORSHeaders()
      }
    });
  }
}
