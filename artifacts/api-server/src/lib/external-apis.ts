/**
 * External API integration utilities
 * HuggingFace, ArXiv, and RSS feeds
 */

import { db } from "@workspace/db";
import { modelCacheTable, newsCacheTable, papersCacheTable } from "@workspace/db";
import { eq, lt, desc } from "drizzle-orm";

const HF_API_BASE = "https://huggingface.co/api";
const ARXIV_API_BASE = "https://export.arxiv.org/api";

/**
 * Fetch models from HuggingFace with caching
 */
export async function fetchHFModels(
  category: string = "llm",
  limit: number = 10,
  offset: number = 0,
  hfToken?: string
) {
  try {
    // Map category to HF pipeline_tag
    const pipelineTagMap: Record<string, string> = {
      llm: "text-generation&sort=likes",
      vision: "image-classification&sort=likes",
      code: "text-generation&tags=code&sort=likes",
      video: "video-classification&sort=likes",
      image: "text-to-image&sort=likes",
      reasoning: "text-generation&tags=reasoning&sort=likes",
      whisper: "automatic-speech-recognition&sort=likes",
    };

    const pipelineTag = pipelineTagMap[category] || "text-generation&sort=likes";
    const url = `${HF_API_BASE}/models?pipeline_tag=${pipelineTag}&limit=${Math.min(limit, 50)}&offset=${offset}`;

    const headers: Record<string, string> = {};
    if (hfToken) {
      headers.Authorization = `Bearer ${hfToken}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000); // 8 second timeout

    try {
      const response = await fetch(url, {
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`HF API returned status ${response.status}`);
      }

      const models = (await response.json()) as any[];
      return {
        models,
        hasMore: models.length === limit,
      };
    } catch (err) {
      clearTimeout(timeout);
      // Return cached models if HF API fails
      const cached = await db
        .select()
        .from(modelCacheTable)
        .where(eq(modelCacheTable.category, category))
        .limit(limit);
      
      if (cached.length > 0) {
        return {
          models: cached.map((c) => c.metadata),
          hasMore: false,
          cached: true,
        };
      }
      throw err;
    }
  } catch (err) {
    console.error("Failed to fetch HF models:", err);
    throw err;
  }
}

/**
 * Cache HuggingFace model metadata for 1 hour
 */
export async function cacheHFModel(modelId: string, metadata: any, category?: string) {
  try {
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour TTL

    // Check if already cached
    const existing = await db
      .select()
      .from(modelCacheTable)
      .where(eq(modelCacheTable.hfModelId, modelId))
      .limit(1);

    if (existing.length > 0) {
      // Update cache
      await db
        .update(modelCacheTable)
        .set({
          metadata,
          cachedAt: new Date(),
          expiresAt,
          category,
        })
        .where(eq(modelCacheTable.hfModelId, modelId));
    } else {
      // Insert new cache
      await db.insert(modelCacheTable).values({
        hfModelId: modelId,
        metadata,
        category,
        cachedAt: new Date(),
        expiresAt,
      });
    }
  } catch (err) {
    console.error("Failed to cache HF model:", err);
  }
}

/**
 * Fetch papers from ArXiv API
 */
export async function fetchArXivPapers(query: string = "cat:cs.AI", maxResults: number = 20) {
  try {
    const url = `${ARXIV_API_BASE}/query?search_query=${encodeURIComponent(query)}&sortBy=submittedDate&sortOrder=descending&max_results=${maxResults}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000); // 10 second timeout

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`ArXiv API returned status ${response.status}`);
    }

    const text = await response.text();
    const papers = parseArXivXML(text);
    return papers;
  } catch (err) {
    console.error("Failed to fetch ArXiv papers:", err);
    // Return cached papers
    const cached = await db
      .select()
      .from(papersCacheTable)
      .where(lt(papersCacheTable.expiresAt, new Date()))
      .orderBy(desc(papersCacheTable.fetchedAt))
      .limit(20);

    if (cached.length > 0) {
      return cached.map((c) => ({
        title: c.title,
        abstract: c.abstract,
        authors: c.authors || [],
        arxivId: c.arxivId,
        url: c.url,
        pdfUrl: c.pdfUrl,
        publishedDate: c.publishedDate,
        categories: c.categories,
        tags: c.tags,
      }));
    }
    throw err;
  }
}

/**
 * Parse ArXiv XML response
 */
function parseArXivXML(xmlText: string) {
  const papers: any[] = [];
  
  // Simple XML parsing (in production, use xml2js or similar)
  const entryRegex = /<entry>[\s\S]*?<\/entry>/g;
  const entries = xmlText.match(entryRegex) || [];

  entries.forEach((entry: string) => {
    const titleMatch = entry.match(/<title>([^<]+)<\/title>/);
    const summaryMatch = entry.match(/<summary>([^<]+)<\/summary>/);
    const idMatch = entry.match(/<id>([^<]+)<\/id>/);
    const publishedMatch = entry.match(/<published>([^<]+)<\/published>/);
    const categoryMatches = entry.match(/<category term="([^"]+)"/g) || [];

    if (titleMatch && idMatch) {
      const arxivId = idMatch[1].split("/abs/")[1];
      papers.push({
        title: titleMatch[1].trim(),
        abstract: summaryMatch ? summaryMatch[1].trim() : "",
        arxivId,
        url: `https://arxiv.org/abs/${arxivId}`,
        pdfUrl: `https://arxiv.org/pdf/${arxivId}.pdf`,
        publishedDate: publishedMatch ? new Date(publishedMatch[1]) : new Date(),
        categories: categoryMatches.map((cat: string) => cat.match(/"([^"]+)"/)?.[1] || ""),
        tags: mapArXivTagsToHashtags(
          categoryMatches.map((cat: string) => cat.match(/"([^"]+)"/)?.[1] || "")
        ),
      });
    }
  });

  return papers;
}

/**
 * Map ArXiv categories to hashtags
 */
function mapArXivTagsToHashtags(categories: string[]): string[] {
  const tagMap: Record<string, string> = {
    "cs.AI": "agent",
    "cs.CV": "vision",
    "cs.CL": "code",
    "eess.AS": "whisper",
  };

  return categories
    .map((cat) => tagMap[cat])
    .filter(Boolean);
}

/**
 * Fetch news from RSS feeds (TechCrunch, The Verge, VentureBeat)
 */
export async function fetchNewsFromRSS() {
  const feeds = [
    {
      source: "techcrunch",
      url: "https://techcrunch.com/feed/",
    },
    {
      source: "theverge",
      url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    },
    {
      source: "venturebeat",
      url: "https://feeds.feedburner.com/venturebeat/SZYF",
    },
  ];

  const allNews: any[] = [];

  for (const feed of feeds) {
    try {
      const response = await fetch(feed.url);
      if (!response.ok) continue;

      const text = await response.text();
      const articles = parseRSSFeed(text, feed.source);
      allNews.push(...articles);
    } catch (err) {
      console.error(`Failed to fetch from ${feed.source}:`, err);
    }
  }

  return allNews;
}

/**
 * Parse RSS feed XML
 */
function parseRSSFeed(xmlText: string, source: string) {
  const articles: any[] = [];

  // Parse RSS items
  const itemRegex = /<item>[\s\S]*?<\/item>/g;
  const items = xmlText.match(itemRegex) || [];

  items.forEach((item: string) => {
    const titleMatch = item.match(/<title>([^<]+)<\/title>/);
    const descriptionMatch = item.match(/<description>([^<]+)<\/description>/);
    const linkMatch = item.match(/<link>([^<]+)<\/link>/);
    const pubDateMatch = item.match(/<pubDate>([^<]+)<\/pubDate>/);
    const imageMatch = item.match(/<image[\s\S]*?<url>([^<]+)<\/url>[\s\S]*?<\/image>/);

    if (titleMatch && linkMatch) {
      articles.push({
        title: titleMatch[1].trim(),
        description: descriptionMatch ? descriptionMatch[1].trim() : "",
        url: linkMatch[1].trim(),
        source,
        imageUrl: imageMatch ? imageMatch[1].trim() : null,
        publishedAt: pubDateMatch ? new Date(pubDateMatch[1]) : new Date(),
      });
    }
  });

  return articles;
}

/**
 * Cache news articles
 */
export async function cacheNewsArticles(articles: any[]) {
  try {
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour TTL

    for (const article of articles) {
      // Check if already exists
      const existing = await db
        .select()
        .from(newsCacheTable)
        .where(eq(newsCacheTable.url, article.url))
        .limit(1);

      if (existing.length === 0) {
        // Insert new
        await db.insert(newsCacheTable).values({
          title: article.title,
          description: article.description,
          url: article.url,
          imageUrl: article.imageUrl,
          source: article.source,
          publishedAt: article.publishedAt,
          fetchedAt: new Date(),
          expiresAt,
        });
      }
    }
  } catch (err) {
    console.error("Failed to cache news:", err);
  }
}

/**
 * Call HuggingFace Inference API
 */
export async function callHFInference(
  modelId: string,
  inputs: string,
  hfToken: string
): Promise<{
  response: string;
  latency: number;
  tokens?: number;
}> {
  try {
    const startTime = Date.now();

    // Use text-generation for LLMs
    const url = `https://api-inference.huggingface.co/models/${modelId}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000); // 30 second timeout

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${hfToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs,
        parameters: {
          max_new_tokens: 200,
          temperature: 0.7,
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const error = (await response.json()) as { error?: string };
      throw new Error(error.error || `HF API returned status ${response.status}`);
    }

    const result: any = await response.json();
    const latency = Date.now() - startTime;

    // Extract text from different response formats
    let text = "";
    if (Array.isArray(result)) {
      text = result[0]?.generated_text || "";
    } else if (result.generated_text) {
      text = result.generated_text;
    }

    return {
      response: text,
      latency,
      tokens: Math.ceil(text.length / 4), // Rough estimation
    };
  } catch (err) {
    console.error("Failed to call HF inference:", err);
    throw err;
  }
}
