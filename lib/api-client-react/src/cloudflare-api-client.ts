/**
 * API Client for SOTA Chat with Cloudflare Workers Caching
 * 
 * All requests go through the Cloudflare Workers API Gateway
 * which serves cached data from KV Store with automatic cache miss recovery.
 */

const API_BASE = import.meta.env.VITE_API_BASE || 'https://api.sotachat.com';
const CACHE_DURATIONS = {
  models: 30 * 60 * 1000,      // 30 minutes
  news: 15 * 60 * 1000,         // 15 minutes
  feed: 2 * 60 * 1000,          // 2 minutes
  counters: 10 * 1000,          // 10 seconds
  papers: 60 * 60 * 1000,       // 1 hour
};

interface ApiResponse<T> {
  data?: T;
  items?: any[];
  success?: boolean;
  cached: boolean;
  timestamp: string;
  error?: string;
}

interface CacheEntry {
  data: any;
  timestamp: number;
}

class ApiClient {
  private cache: Map<string, CacheEntry> = new Map();

  async getModels(category: string = 'llm', page: number = 0) {
    const cacheKey = `models:${category}:${page}`;
    
    // Check local cache first
    if (this.cache.has(cacheKey)) {
      const entry = this.cache.get(cacheKey)!;
      if (Date.now() - entry.timestamp < CACHE_DURATIONS.models) {
        console.log(`✓ Models loaded from local cache (${category} page ${page})`);
        return { ...entry.data, fromLocalCache: true };
      }
    }

    try {
      const response = await fetch(
        `${API_BASE}/api/models?category=${category}&page=${page}`,
        {
          headers: {
            'Accept': 'application/json'
          }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data: ApiResponse<any> = await response.json();
      const fromCache = response.headers.get('X-Cache') === 'HIT';

      // Store in local cache
      this.cache.set(cacheKey, {
        data,
        timestamp: Date.now()
      });

      console.log(`${fromCache ? '⚡ Models from KV cache' : '🔴 Live models'} (${category} page ${page})`);
      
      return { ...data, fromCache };

    } catch (error) {
      console.error('Failed to fetch models:', error);
      
      // Fallback to local cache if available
      if (this.cache.has(cacheKey)) {
        return { ...this.cache.get(cacheKey)!.data, fromLocalCache: true, error: String(error) };
      }
      
      throw error;
    }
  }

  async getNews(sort: 'latest' | 'popular' | 'trending' = 'latest', page: number = 0) {
    const cacheKey = `news:${sort}:${page}`;
    
    if (this.cache.has(cacheKey)) {
      const entry = this.cache.get(cacheKey)!;
      if (Date.now() - entry.timestamp < CACHE_DURATIONS.news) {
        console.log(`✓ News loaded from local cache (${sort} page ${page})`);
        return { ...entry.data, fromLocalCache: true };
      }
    }

    try {
      const response = await fetch(
        `${API_BASE}/api/news?sort=${sort}&page=${page}`,
        {
          headers: { 'Accept': 'application/json' }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data: ApiResponse<any> = await response.json();
      const fromCache = response.headers.get('X-Cache') === 'HIT';

      this.cache.set(cacheKey, {
        data,
        timestamp: Date.now()
      });

      console.log(`${fromCache ? '⚡ News from KV cache' : '🔴 Live news'} (${sort} page ${page})`);
      
      return { ...data, fromCache };

    } catch (error) {
      console.error('Failed to fetch news:', error);
      if (this.cache.has(cacheKey)) {
        return { ...this.cache.get(cacheKey)!.data, fromLocalCache: true, error: String(error) };
      }
      throw error;
    }
  }

  async getFeed(userId: string, page: number = 0) {
    const cacheKey = `feed:${userId}:${page}`;
    
    if (this.cache.has(cacheKey)) {
      const entry = this.cache.get(cacheKey)!;
      if (Date.now() - entry.timestamp < CACHE_DURATIONS.feed) {
        return { ...entry.data, fromLocalCache: true };
      }
    }

    try {
      const response = await fetch(
        `${API_BASE}/api/feed/${userId}?page=${page}`,
        {
          headers: {
            'Accept': 'application/json',
            'Authorization': `Bearer ${this.getAuthToken()}`
          }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data: ApiResponse<any> = await response.json();
      const fromCache = response.headers.get('X-Cache') === 'HIT';

      this.cache.set(cacheKey, {
        data,
        timestamp: Date.now()
      });

      console.log(`${fromCache ? '⚡ Feed from KV cache' : '🔴 Live feed'} (user ${userId} page ${page})`);
      
      return { ...data, fromCache };

    } catch (error) {
      console.error('Failed to fetch feed:', error);
      throw error;
    }
  }

  async getPapers(tag: string = 'cs.AI', page: number = 0) {
    const cacheKey = `papers:${tag}:${page}`;
    
    if (this.cache.has(cacheKey)) {
      const entry = this.cache.get(cacheKey)!;
      if (Date.now() - entry.timestamp < CACHE_DURATIONS.papers) {
        return { ...entry.data, fromLocalCache: true };
      }
    }

    try {
      const response = await fetch(
        `${API_BASE}/api/papers?tag=${tag}&page=${page}`,
        {
          headers: { 'Accept': 'application/json' }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data: ApiResponse<any> = await response.json();
      const fromCache = response.headers.get('X-Cache') === 'HIT';

      this.cache.set(cacheKey, {
        data,
        timestamp: Date.now()
      });

      return { ...data, fromCache };

    } catch (error) {
      console.error('Failed to fetch papers:', error);
      throw error;
    }
  }

  async getCounters(entityType: 'post' | 'model' | 'news', entityId: string) {
    const cacheKey = `counters:${entityType}:${entityId}`;
    
    if (this.cache.has(cacheKey)) {
      const entry = this.cache.get(cacheKey)!;
      if (Date.now() - entry.timestamp < CACHE_DURATIONS.counters) {
        return entry.data;
      }
    }

    try {
      const response = await fetch(
        `${API_BASE}/api/counters/${entityType}/${entityId}`,
        {
          headers: { 'Accept': 'application/json' }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      this.cache.set(cacheKey, {
        data,
        timestamp: Date.now()
      });

      return data;

    } catch (error) {
      console.error('Failed to fetch counters:', error);
      // Return defaults on error
      return {
        likes: 0,
        comments: 0,
        reposts: 0,
        user_liked: false
      };
    }
  }

  async updateCounters(
    entityType: 'post' | 'model' | 'news',
    entityId: string,
    type: 'like' | 'comment' | 'repost',
    action: 'increment' | 'decrement'
  ) {
    const cacheKey = `counters:${entityType}:${entityId}`;
    
    // Optimistic update - clear local cache
    this.cache.delete(cacheKey);

    try {
      const response = await fetch(`${API_BASE}/api/counters/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.getAuthToken()}`
        },
        body: JSON.stringify({
          type,
          entity_id: entityId,
          entity_type: entityType,
          user_id: this.getUserId(),
          action
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const result = await response.json();
      
      // Cache the updated counters
      this.cache.set(cacheKey, {
        data: result.counter,
        timestamp: Date.now()
      });

      return result;

    } catch (error) {
      console.error('Failed to update counters:', error);
      throw error;
    }
  }

  async uploadMedia(file: File, userId: string): Promise<{ url: string; success: boolean }> {
    try {
      // Convert to WebP for compression
      const webp = await this.convertToWebP(file);
      const key = `posts/${userId}/${Date.now()}.webp`;

      const response = await fetch(`${API_BASE}/api/upload`, {
        method: 'POST',
        headers: {
          'X-File-Key': key,
          'X-File-Name': file.name,
          'Content-Type': 'image/webp',
          'Authorization': `Bearer ${this.getAuthToken()}`
        },
        body: webp
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const result = await response.json();
      return { url: result.url, success: true };

    } catch (error) {
      console.error('Failed to upload media:', error);
      throw error;
    }
  }

  private async convertToWebP(file: File): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(img, 0, 0);
          canvas.toBlob(
            (blob) => resolve(blob!),
            'image/webp',
            0.8
          );
        };
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = e.target?.result as string;
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }

  invalidateCache(pattern?: string) {
    if (!pattern) {
      this.cache.clear();
      console.log('🔄 All cache cleared');
    } else {
      for (const key of this.cache.keys()) {
        if (key.includes(pattern)) {
          this.cache.delete(key);
        }
      }
      console.log(`🔄 Cache cleared for pattern: ${pattern}`);
    }
  }

  private getAuthToken(): string {
    // In a real app, get from localStorage or auth provider
    return localStorage.getItem('auth_token') || '';
  }

  private getUserId(): string {
    // In a real app, get from auth provider
    return localStorage.getItem('user_id') || '1';
  }
}

export const apiClient = new ApiClient();

// Export individual methods for easier usage
export const useModels = (category: string = 'llm', page: number = 0) =>
  apiClient.getModels(category, page);

export const useNews = (sort: 'latest' | 'popular' | 'trending' = 'latest', page: number = 0) =>
  apiClient.getNews(sort, page);

export const useFeed = (userId: string, page: number = 0) =>
  apiClient.getFeed(userId, page);

export const usePapers = (tag: string = 'cs.AI', page: number = 0) =>
  apiClient.getPapers(tag, page);

export const useCounters = (entityType: 'post' | 'model' | 'news', entityId: string) =>
  apiClient.getCounters(entityType, entityId);

export const useUploadMedia = (file: File, userId: string) =>
  apiClient.uploadMedia(file, userId);
