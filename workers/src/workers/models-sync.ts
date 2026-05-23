import type { Env } from '../types';
import { cachePut, fetchWithTimeout, generateCacheKey } from '../utils';

export async function syncModels(env: Env) {
  const categories = {
    llm: 'pipeline_tag=text-generation&sort=likes',
    vision: 'pipeline_tag=image-classification&sort=likes',
    code: 'pipeline_tag=text-generation&tags=code&sort=likes',
    video: 'pipeline_tag=video-classification&sort=likes',
    image: 'pipeline_tag=text-to-image&sort=likes',
    reasoning: 'pipeline_tag=text-generation&tags=reasoning&sort=likes',
    whisper: 'pipeline_tag=automatic-speech-recognition&sort=likes'
  };

  const hfApiBase = 'https://huggingface.co/api/models';
  const results: Record<string, any> = {};

  for (const [category, query] of Object.entries(categories)) {
    console.log(`Syncing models for category: ${category}`);
    const categoryModels: any[] = [];

    try {
      // Fetch 3 pages (30 models per category)
      for (let page = 0; page < 3; page++) {
        const url = `${hfApiBase}?${query}&limit=10&offset=${page * 10}`;
        
        const response = await fetchWithTimeout(url, {
          headers: {
            'Authorization': `Bearer ${env.HF_TOKEN}`,
            'User-Agent': 'SOTA-Chat-Sync/1.0'
          }
        }, 15000);

        if (!response.ok) {
          console.warn(`Failed to fetch ${category} page ${page}: ${response.status}`);
          continue;
        }

        const models = await response.json();
        
        if (!Array.isArray(models)) {
          console.warn(`Invalid response for ${category} page ${page}`);
          continue;
        }

        // Transform HF models to our format
        const transformed = models.map((m: any) => ({
          id: m.modelId,
          name: m.modelId.split('/')[1],
          author: m.modelId.split('/')[0],
          description: m.description || '',
          downloads: m.downloads || 0,
          likes: m.likes || 0,
          tags: m.tags || [],
          pipeline_tag: m.pipeline_tag,
          url: `https://huggingface.co/${m.modelId}`,
          lastModified: m.lastModified,
          gated: m.gated,
          private: m.private
        }));

        categoryModels.push(...transformed);
      }

      // Save to KV
      const key = generateCacheKey('models', category);
      await cachePut(env.KV, key, {
        models: categoryModels,
        count: categoryModels.length,
        updated_at: new Date().toISOString()
      }, 1800); // 30 minutes

      results[category] = {
        success: true,
        count: categoryModels.length,
        cached_at: new Date().toISOString()
      };

      console.log(`✓ Synced ${categoryModels.length} models for ${category}`);

    } catch (error) {
      console.error(`Failed to sync ${category}:`, error);
      results[category] = {
        success: false,
        error: String(error),
        cached_at: new Date().toISOString()
      };
    }

    // Rate limit: wait 500ms between categories
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  return results;
}

export async function handleModelsSync(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const results = await syncModels(env);
    
    return new Response(JSON.stringify({
      success: true,
      results,
      timestamp: new Date().toISOString()
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({
      success: false,
      error: String(error)
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
