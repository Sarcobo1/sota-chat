import pg from 'pg';
const { Client } = pg;

const connectionString = "postgresql://postgres:Azizbek910488814@db.tbglcblefddayfwbylzw.supabase.co:5432/postgres";

async function test() {
  const client = new Client({
    connectionString,
    ssl: {
      rejectUnauthorized: false
    }
  });

  try {
    console.log("Connecting...");
    await client.connect();
    console.log("Connected successfully!");
    const res = await client.query('SELECT NOW()');
    console.log("Time from DB:", res.rows[0]);
    await client.end();
  } catch (err) {
    console.error("Connection failed:", err);
  }
}

test();
