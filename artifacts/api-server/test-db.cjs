const { Client } = require('pg');

const connectionString = "postgresql://postgres.tbglcblefddayfwbylzw:Azizbek910488814@aws-1-ap-southeast-2.pooler.supabase.com:6543/postgres";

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
