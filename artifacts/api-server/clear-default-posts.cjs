const pg = require('pg');
const { Client } = pg;

const connectionString = "postgresql://postgres.tbglcblefddayfwbylzw:Azizbek910488814@aws-1-ap-southeast-2.pooler.supabase.com:6543/postgres";

async function clearPosts() {
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    
    console.log("🧹 Clearing post likes...");
    await client.query("DELETE FROM post_likes");

    console.log("🧹 Clearing comments...");
    await client.query("DELETE FROM comments");

    console.log("🧹 Clearing reposts...");
    await client.query("DELETE FROM reposts");

    console.log("🧹 Clearing posts...");
    const res = await client.query("DELETE FROM posts");
    console.log(`✅ Cleared default posts table! Deleted ${res.rowCount} rows.`);
    
  } catch (err) {
    console.error("❌ Failed to clear default posts:", err);
  } finally {
    await client.end();
  }
}

clearPosts();
