const pg = require('pg');
const { Client } = pg;
const connectionString = 'postgresql://postgres.tbglcblefddayfwbylzw:Azizbek910488814@aws-1-ap-southeast-2.pooler.supabase.com:6543/postgres';

async function checkPosts() {
  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    const res = await client.query('SELECT id, content, author_id, created_at FROM posts ORDER BY created_at DESC LIMIT 10');
    console.log(`Total posts in database: ${res.rows.length}`);
    console.log(JSON.stringify(res.rows, null, 2));
  } finally {
    await client.end();
  }
}
checkPosts();
