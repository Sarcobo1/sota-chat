import type { Env } from './types';
import { syncModels, handleModelsSync } from './workers/models-sync';
import { syncNews, handleNewsSync } from './workers/news-sync';
import { handleCounterRequest } from './workers/counters';
import { handleModelsRequest, handleNewsRequest, handleFeedRequest, handlePapersRequest, handleHealthCheck } from './workers/api-gateway';
import { handleMediaUpload, invalidateMediaCache } from './workers/media-upload';
import { createCORSHeaders } from './utils';

// Handle scheduled events (cron jobs)
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: createCORSHeaders()
      });
    }

    try {
      // Health check
      if (pathname === '/health') {
        return handleHealthCheck(env);
      }

      // API Gateway routes
      if (pathname === '/api/models') {
        return handleModelsRequest(request, env, url);
      }

      if (pathname === '/api/news') {
        return handleNewsRequest(request, env, url);
      }

      if (pathname.startsWith('/api/feed/')) {
        const userId = pathname.split('/')[3];
        return handleFeedRequest(request, env, url, userId);
      }

      if (pathname === '/api/papers') {
        return handlePapersRequest(request, env, url);
      }

      // Counter routes
      if (pathname.startsWith('/api/counters/')) {
        const parts = pathname.split('/').slice(3);
        return handleCounterRequest(request, env, parts);
      }

      // Media upload routes
      if (pathname === '/api/upload') {
        return handleMediaUpload(request, env);
      }

      if (pathname === '/api/cache/invalidate') {
        return invalidateMediaCache(request, env);
      }

      // Admin/sync routes (in production, add authentication)
      if (pathname === '/admin/sync/models') {
        return handleModelsSync(request, env);
      }

      if (pathname === '/admin/sync/news') {
        return handleNewsSync(request, env);
      }

      // 404
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: {
          'Content-Type': 'application/json',
          ...createCORSHeaders()
        }
      });

    } catch (error) {
      console.error('Request error:', error);
      return new Response(JSON.stringify({
        error: 'Internal server error',
        message: String(error)
      }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          ...createCORSHeaders()
        }
      });
    }
  },

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log(`⏰ Cron job triggered at ${new Date().toISOString()}`);

    try {
      // Run sync jobs in parallel with timeout protection
      const syncPromises = [];

      // Models sync every 30 minutes (minute 0 and 30)
      const now = new Date();
      if (now.getMinutes() % 30 === 0) {
        console.log('Starting models sync...');
        syncPromises.push(
          Promise.race([
            syncModels(env),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Models sync timeout')), 240000))
          ]).catch(err => console.error('Models sync error:', err))
        );
      }

      // News sync every 15 minutes
      if (now.getMinutes() % 15 === 0) {
        console.log('Starting news sync...');
        syncPromises.push(
          Promise.race([
            syncNews(env),
            new Promise((_, reject) => setTimeout(() => reject(new Error('News sync timeout')), 120000))
          ]).catch(err => console.error('News sync error:', err))
        );
      }

      // Run all syncs in parallel
      if (syncPromises.length > 0) {
        await Promise.all(syncPromises);
        console.log('✓ All sync jobs completed');
      }

    } catch (error) {
      console.error('Scheduled event error:', error);
    }
  }
};
