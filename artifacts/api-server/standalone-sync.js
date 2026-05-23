import pg from 'pg';
const { Client } = pg;

const connectionString = "postgresql://postgres.tbglcblefddayfwbylzw:Azizbek910488814@aws-1-ap-southeast-2.pooler.supabase.com:6543/postgres";

const FEEDS = [
  { name: "TechCrunch AI", url: "https://techcrunch.com/category/artificial-intelligence/feed/" },
  { name: "The Verge AI", url: "https://www.theverge.com/ai-artificial-intelligence/rss/index.xml" },
  { name: "OpenAI Blog", url: "https://openai.com/news/rss.xml" }
];

async function fetchAndParseRSS(feedUrl) {
  try {
    const response = await fetch(feedUrl);
    const text = await response.text();
    
    const items = [];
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
      
      if (title && link) {
        items.push({
          title: title.trim(),
          link: link.trim(),
          pubDate: pubDate ? new Date(pubDate) : new Date(),
          description: (description || "").trim()
        });
      }
    }
    
    return items;
  } catch (err) {
    console.error(`Failed to fetch ${feedUrl}:`, err);
    return [];
  }
}

async function sync() {
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    console.log("Connected to DB.");

    for (const feed of FEEDS) {
      console.log(`Fetching ${feed.name}...`);
      const items = await fetchAndParseRSS(feed.url);
      console.log(`Found ${items.length} items.`);
      
      for (const item of items) {
        try {
          await client.query(`
            INSERT INTO news (title, content, url, source_name, published_at, created_at)
            VALUES ($1, $2, $3, $4, $5, NOW())
            ON CONFLICT (url) DO NOTHING
          `, [item.title, item.description, item.link, feed.name, item.pubDate]);
        } catch (err) {
          // ignore
        }
      }
    }
    console.log("Sync finished!");
  } catch (err) {
    console.error("Sync failed:", err);
  } finally {
    await client.end();
  }
}

sync();
