import type { Env, NewsArticle } from '../types';
import { parseRSSFeed, cachePut, fetchWithTimeout, generateCacheKey } from '../utils';

interface NewsSource {
  name: string;
  url: string;
  filter?: string;
}

export async function syncNews(env: Env): Promise<NewsArticle[]> {
  const sources: NewsSource[] = [
    {
      name: 'TechCrunch AI',
      url: 'https://techcrunch.com/category/artificial-intelligence/feed/',
      filter: 'AI|artificial intelligence|machine learning|LLM|GPT'
    },
    {
      name: 'The Verge AI',
      url: 'https://www.theverge.com/ai-artificial-intelligence/rss/index.xml'
    },
    {
      name: 'VentureBeat AI',
      url: 'https://feeds.feedburner.com/venturebeat/SZYF'
    },
    {
      name: 'ArXiv CS.AI',
      url: 'https://export.arxiv.org/rss/cs.AI'
    },
    {
      name: 'OpenAI Blog',
      url: 'https://openai.com/news/rss.xml'
    },
    {
      name: 'Hugging Face',
      url: 'https://huggingface.co/blog/feed.xml'
    },
    {
      name: 'MIT Technology Review',
      url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed/'
    }
  ];

  const allArticles: NewsArticle[] = [];

  for (const source of sources) {
    try {
      console.log(`Fetching news from ${source.name}`);
      
      const response = await fetchWithTimeout(source.url, {
        headers: { 'User-Agent': 'SOTA-Chat-News-Sync/1.0' }
      }, 15000);

      if (!response.ok) {
        console.warn(`Failed to fetch ${source.name}: ${response.status}`);
        continue;
      }

      const xml = await response.text();
      const articles = await parseRSSFeed(xml, source.name);

      // Filter if pattern provided
      let filtered = articles;
      if (source.filter) {
        const filterRegex = new RegExp(source.filter, 'i');
        filtered = articles.filter(a => 
          filterRegex.test(a.title) || filterRegex.test(a.description || '')
        );
      }

      console.log(`✓ Fetched ${filtered.length} articles from ${source.name}`);
      allArticles.push(...filtered);

      // Rate limit
      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (error) {
      console.error(`Error fetching ${source.name}:`, error);
    }
  }

  // Sort by date and deduplicate by URL
  const uniqueUrls = new Set<string>();
  const sorted = allArticles
    .sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime())
    .filter(article => {
      if (uniqueUrls.has(article.url)) return false;
      uniqueUrls.add(article.url);
      return true;
    })
    .slice(0, 100); // Keep top 100

  // Save latest
  const latestKey = generateCacheKey('news', 'latest');
  await cachePut(env.KV, latestKey, {
    articles: sorted,
    count: sorted.length,
    updated_at: new Date().toISOString()
  }, 900); // 15 minutes

  // Save popular (shuffled by likes/engagement simulation)
  const popularKey = generateCacheKey('news', 'popular');
  const popular = sorted.slice().sort(() => Math.random() - 0.5);
  await cachePut(env.KV, popularKey, {
    articles: popular,
    count: popular.length,
    updated_at: new Date().toISOString()
  }, 900); // 15 minutes

  // Save trending (first 20)
  const trendingKey = generateCacheKey('news', 'trending');
  await cachePut(env.KV, trendingKey, {
    articles: sorted.slice(0, 20),
    count: Math.min(20, sorted.length),
    updated_at: new Date().toISOString()
  }, 900); // 15 minutes

  return sorted;
}

export async function handleNewsSync(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const articles = await syncNews(env);
    
    return new Response(JSON.stringify({
      success: true,
      articles_synced: articles.length,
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
