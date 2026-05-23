import pg from 'pg';
const { Client } = pg;

const connectionString = "postgresql://postgres.tbglcblefddayfwbylzw:Azizbek910488814@aws-1-ap-southeast-2.pooler.supabase.com:6543/postgres";

async function fix() {
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    
    console.log("Fixing sequence...");
    await client.query("SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT MAX(id) FROM users))");
    
    console.log("Creating ai_engineer...");
    await client.query(`
      INSERT INTO users (username, display_name, bio, is_verified, created_at, updated_at)
      VALUES ('ai_engineer', 'AI Engineer', 'Master of Synapse', true, NOW(), NOW())
      ON CONFLICT (username) DO UPDATE SET display_name = EXCLUDED.display_name
    `);
    
    console.log("Success!");
  } catch (err) {
    console.error("Failed:", err);
  } finally {
    await client.end();
  }
}

fix();
