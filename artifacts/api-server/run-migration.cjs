const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const connectionString = "postgresql://postgres.tbglcblefddayfwbylzw:Azizbek910488814@aws-1-ap-southeast-2.pooler.supabase.com:6543/postgres";

async function migrate() {
  const client = new Client({
    connectionString,
    ssl: {
      rejectUnauthorized: false
    }
  });

  try {
    console.log("Connecting...");
    await client.connect();
    console.log("Connected! Reading SQL...");

    const sqlPath = path.join(__dirname, '../../lib/db/drizzle/0000_clean_white_tiger.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    // Split by statement-breakpoint
    const statements = sql.split('--> statement-breakpoint');

    console.log(`Executing ${statements.length} statements...`);

    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i].trim();
      if (!stmt) continue;
      
      console.log(`Executing statement ${i + 1}...`);
      await client.query(stmt);
    }

    console.log("Migration completed successfully!");
  } catch (err) {
    console.error("Migration failed:", err);
  } finally {
    await client.end();
  }
}

migrate();
