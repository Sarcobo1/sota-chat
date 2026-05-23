import { db, newsTable } from "@workspace/db";
import { logger } from "../lib/logger";

const FEEDS = [
  { name: "The Decoder", url: "https://the-decoder.com/feed/" },
  { name: "VentureBeat AI", url: "https://venturebeat.com/category/ai/feed/" },
  { name: "AI News", url: "https://www.artificialintelligence-news.com/feed/" }
];

async function fetchAndParseRSS(feedUrl: string) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000); // 10 second timeout
    
    const response = await fetch(feedUrl, { 
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Synapse/1.0)'
      }
    });
    clearTimeout(timeout);
    
    if (!response.ok) {
      logger.warn({ feedUrl, status: response.status }, "RSS feed returned non-200 status");
      return [];
    }
    
    const text = await response.text();
    
    // Basic regex-based parsing for items
    // This is a fallback since we don't have a full XML parser library installed
    const items: any[] = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;
    
    while ((match = itemRegex.exec(text)) !== null) {
      const content = match[1];
      const title = content.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] || 
                    content.match(/<title>([\s\S]*?)<\/title>/)?.[1];
      const link = content.match(/<link>([\s\S]*?)<\/link>/)?.[1];
      const pubDate = content.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1];
      const description = content.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/)?.[1] ||
                          content.match(/<description>([\s\S]*?)<\/description>/)?.[1];
      
      // Try multiple image sources in order of preference
      let imageUrl = 
        content.match(/<image><url>([\s\S]*?)<\/url>/)?.[1] ||  // Standard RSS image
        content.match(/<media:content url="([^"]+)"/)?.[1] ||    // Media RSS
        content.match(/<media:thumbnail url="([^"]+)"/)?.[1] ||  // Media thumbnail
        content.match(/<enclosure[^>]*url="([^"]+)"[^>]*type="image/)?.[1] || // Enclosure with image type
        content.match(/og:image[^>]*content="([^"]+)"/)?.[1];    // OpenGraph image
      
      if (title && link) {
        items.push({
          title: title.trim().substring(0, 500),
          link: link.trim(),
          pubDate: pubDate ? new Date(pubDate) : new Date(),
          description: (description || "").trim().substring(0, 1000),
          imageUrl: imageUrl?.trim()
        });
      }
    }
    
    logger.info({ feedUrl, itemCount: items.length }, "Successfully parsed RSS feed");
    return items;
  } catch (err) {
    logger.error({ err, feedUrl }, "Failed to fetch or parse RSS");
    return [];
  }
}

export async function syncNews() {
  logger.info("Starting news sync...");
  let newItemsCount = 0;

  for (const feed of FEEDS) {
    const items = await fetchAndParseRSS(feed.url);
    
    for (const item of items) {
      try {
        await db.insert(newsTable).values({
          title: item.title,
          content: item.description,
          url: item.link,
          sourceName: feed.name,
          publishedAt: item.pubDate,
          imageUrl: item.imageUrl,
        }).onConflictDoNothing();
        
        newItemsCount++;
      } catch (err) {
        // Silently fail on individual item insert (usually duplicate URL)
      }
    }
  }

  logger.info({ newItemsCount }, "News sync completed");
}

// Simple interval-based execution
export function startNewsWorker() {
  // Run once on start
  syncNews();
  
  // Run every hour
  setInterval(syncNews, 60 * 60 * 1000);
}
