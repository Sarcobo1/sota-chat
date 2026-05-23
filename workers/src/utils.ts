import type { NewsArticle } from './types';

export async function parseRSSFeed(xml: string, sourceName: string): Promise<NewsArticle[]> {
  const articles: NewsArticle[] = [];
  
  // Extract items from RSS
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;
  
  while ((match = itemRegex.exec(xml)) !== null) {
    const item = match[1];
    
    const title = extractTag(item, 'title');
    const link = extractTag(item, 'link');
    const description = extractTag(item, 'description');
    const pubDate = extractTag(item, 'pubDate');
    const imageUrl = extractImage(item) || undefined;
    const guid = extractTag(item, 'guid') || link;
    
    if (title && link) {
      articles.push({
        id: guid || `${sourceName}-${Date.now()}`,
        title: cleanText(title),
        description: cleanText(description || '').slice(0, 300),
        url: link,
        image_url: imageUrl,
        source: sourceName,
        published_at: pubDate || new Date().toISOString(),
        content: cleanText(description || '').slice(0, 1000)
      });
    }
  }
  
  return articles;
}

export function extractTag(xml: string, tag: string): string | null {
  // Handle CDATA sections
  const cdataRegex = new RegExp(`<${tag}><\\!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, 'i');
  const cdataMatch = cdataRegex.exec(xml);
  if (cdataMatch) return cdataMatch[1];
  
  // Handle regular tags
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = regex.exec(xml);
  return match ? match[1] : null;
}

export function extractImage(xml: string): string | null {
  // Try multiple image sources
  const sources = [
    /<image><url>([\s\S]*?)<\/url>/i,                    // Standard RSS
    /<media:content url="([^"]+)"/i,                      // Media RSS
    /<media:thumbnail url="([^"]+)"/i,                    // Media thumbnail
    /<enclosure[^>]*url="([^"]+)"[^>]*type="image/i,     // Enclosure with image
    /og:image[^>]*content="([^"]+)"/i,                   // OpenGraph
    /<img[^>]*src="([^"]+)"/i                             // HTML img tag
  ];
  
  for (const regex of sources) {
    const match = regex.exec(xml);
    if (match) return match[1].trim();
  }
  
  return null;
}

export function cleanText(text: string): string {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeout: number = 10000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

export async function cacheGet<T>(
  kv: KVNamespace,
  key: string,
  parser: (data: string) => T
): Promise<T | null> {
  const cached = await kv.get(key);
  if (!cached) return null;
  
  try {
    return parser(cached);
  } catch (error) {
    console.error(`Failed to parse cached data for ${key}:`, error);
    return null;
  }
}

export async function cachePut<T>(
  kv: KVNamespace,
  key: string,
  data: T,
  ttl: number = 1800
): Promise<void> {
  const serialized = JSON.stringify(data);
  await kv.put(key, serialized, { expirationTtl: ttl });
}

export function generateCacheKey(prefix: string, ...parts: (string | number)[]): string {
  return [prefix, ...parts].join(':');
}

export function getPageBounds(page: number = 0, pageSize: number = 10): [number, number] {
  return [page * pageSize, (page + 1) * pageSize - 1];
}

export function paginate<T>(items: T[], page: number = 0, pageSize: number = 10) {
  const [start, end] = getPageBounds(page, pageSize);
  return {
    items: items.slice(start, end + 1),
    hasMore: items.length > end + 1,
    total: items.length,
    page,
    pageSize
  };
}

export function createCORSHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json',
    'Cache-Control': 'public, max-age=60'
  };
}

export function createSuccessResponse<T>(data: T, fromCache: boolean = false) {
  return {
    success: true,
    data,
    cached: fromCache,
    timestamp: new Date().toISOString()
  };
}

export function createErrorResponse(message: string, status: number = 400) {
  return {
    success: false,
    error: message,
    timestamp: new Date().toISOString()
  };
}
