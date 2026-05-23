import pg from "pg";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL must be set to run this script.");
    process.exit(1);
  }

  const client = new pg.Client({ connectionString: url });
  await client.connect();

  try {
    console.log("Ensuring enum types exist...");
    await client.query(`
      DO $$
      BEGIN
        CREATE TYPE claim_status AS ENUM ('PENDING', 'VERIFIED', 'DISPUTED');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$;
    `);

    console.log("Creating interactive feature tables if needed...");
    await client.query(`
      CREATE TABLE IF NOT EXISTS claims (
        id SERIAL PRIMARY KEY,
        target_model TEXT NOT NULL,
        metric TEXT NOT NULL,
        source_url TEXT,
        status claim_status NOT NULL DEFAULT 'PENDING',
        delta_score real NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS impact_votes (
        id SERIAL PRIMARY KEY,
        news_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        technical_importance INTEGER NOT NULL,
        hype_factor INTEGER NOT NULL,
        authenticity INTEGER NOT NULL,
        created_at timestamptz NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS user_streaks (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        current_streak INTEGER NOT NULL DEFAULT 0,
        last_challenge_date timestamptz,
        updated_at timestamptz NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS model_reputation (
        id SERIAL PRIMARY KEY,
        model_name TEXT NOT NULL,
        developer_id INTEGER NOT NULL,
        reputation_score INTEGER NOT NULL DEFAULT 0,
        test_count INTEGER NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT NOW(),
        updated_at timestamptz NOT NULL DEFAULT NOW(),
        UNIQUE(model_name, developer_id)
      );
    `);

    console.log("Interactive schema migration complete.");
  } catch (err) {
    console.error("Schema migration failed:", err);
    process.exit(2);
  } finally {
    await client.end();
  }
}

main();
