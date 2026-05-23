const pg = require('pg');
const { Client } = pg;
const connectionString = 'postgresql://postgres.tbglcblefddayfwbylzw:Azizbek910488814@aws-1-ap-southeast-2.pooler.supabase.com:6543/postgres';

async function checkUsers() {
  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    const res = await client.query('SELECT id, username, display_name FROM users ORDER BY id LIMIT 10');
    console.log(`Total users: ${res.rowCount}`);
    console.log(JSON.stringify(res.rows, null, 2));
  } finally {
    await client.end();
  }
}
checkUsers();
