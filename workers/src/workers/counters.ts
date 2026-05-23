import type { Env, Counter } from '../types';
import { cachePut, generateCacheKey, cacheGet } from '../utils';

interface CounterUpdate {
  type: 'like' | 'comment' | 'repost';
  entity_id: string;
  entity_type: 'post' | 'model' | 'news';
  user_id: string;
  action: 'increment' | 'decrement';
}

export async function getCounter(
  env: Env,
  entityType: 'post' | 'model' | 'news',
  entityId: string
): Promise<Counter> {
  const key = generateCacheKey('counters', entityType, entityId);
  
  const cached = await cacheGet(env.KV, key, (data) => JSON.parse(data));
  if (cached) return cached as Counter;

  // Default counter
  const defaultCounter: Counter = {
    likes: 0,
    comments: 0,
    reposts: 0,
    user_liked: false
  };

  if (entityType === 'post') defaultCounter.post_id = entityId;
  if (entityType === 'model') defaultCounter.model_id = entityId;
  if (entityType === 'news') defaultCounter.news_id = entityId;

  return defaultCounter;
}

export async function updateCounter(
  env: Env,
  update: CounterUpdate
): Promise<Counter> {
  const counter = await getCounter(env, update.entity_type, update.entity_id);
  
  if (update.type === 'like') {
    counter.likes = Math.max(0, counter.likes + (update.action === 'increment' ? 1 : -1));
  } else if (update.type === 'comment') {
    counter.comments = Math.max(0, counter.comments + (update.action === 'increment' ? 1 : -1));
  } else if (update.type === 'repost') {
    counter.reposts = Math.max(0, counter.reposts + (update.action === 'increment' ? 1 : -1));
  }

  // Save updated counter
  const key = generateCacheKey('counters', update.entity_type, update.entity_id);
  await cachePut(env.KV, key, counter, 86400); // 24 hours

  return counter;
}

export async function syncCounterWithSupabase(
  env: Env,
  entityType: 'post' | 'model' | 'news',
  entityId: string
): Promise<void> {
  // This would be called periodically to sync KV with source of truth
  // For now, this is a placeholder that would call Supabase
  
  try {
    const supabaseUrl = env.SUPABASE_URL;
    const serviceKey = env.SUPABASE_SERVICE_KEY;

    if (!supabaseUrl || !serviceKey) {
      console.warn('Supabase credentials not configured');
      return;
    }

    let tableName = 'post_likes';
    let query = `select count(*) as likes from post_likes where post_id = ${entityId}`;

    if (entityType === 'model') {
      query = `select count(*) as likes from model_likes where model_id = ${entityId}`;
    } else if (entityType === 'news') {
      query = `select count(*) as likes from news_likes where news_id = ${entityId}`;
    }

    // Call Supabase RPC or REST API
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/get_counters`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${serviceKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ entity_type: entityType, entity_id: entityId })
    });

    if (response.ok) {
      const data = (await response.json()) as Record<string, any>;
      
      const counter: Counter = {
        likes: typeof data.likes === 'number' ? data.likes : 0,
        comments: typeof data.comments === 'number' ? data.comments : 0,
        reposts: typeof data.reposts === 'number' ? data.reposts : 0,
        user_liked: false
      };

      if (entityType === 'post') counter.post_id = entityId;
      if (entityType === 'model') counter.model_id = entityId;
      if (entityType === 'news') counter.news_id = entityId;

      const key = generateCacheKey('counters', entityType, entityId);
      await cachePut(env.KV, key, counter, 86400);
    }
  } catch (error) {
    console.error('Failed to sync counter with Supabase:', error);
  }
}

export async function handleCounterRequest(
  request: Request,
  env: Env,
  pathParts: string[]
): Promise<Response> {
  const method = request.method;
  const entityType = pathParts[0] as 'post' | 'model' | 'news';
  const entityId = pathParts[1];

  if (method === 'GET') {
    // GET /counters/{entityType}/{entityId}
    if (!entityType || !entityId) {
      return new Response(JSON.stringify({ error: 'Missing parameters' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const counter = await getCounter(env, entityType, entityId);
    return new Response(JSON.stringify(counter), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=10',
        'X-Cache': 'HIT'
      }
    });
  }

  if (method === 'POST') {
    // POST /counters/update
    try {
      const body = await request.json() as CounterUpdate;
      const updated = await updateCounter(env, body);
      
      return new Response(JSON.stringify({
        success: true,
        counter: updated
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    } catch (error) {
      return new Response(JSON.stringify({
        error: 'Invalid request'
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  return new Response(JSON.stringify({ error: 'Method not allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json' }
  });
}
