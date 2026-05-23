const { Client } = require('pg');

async function main(){
  const url = process.env.DATABASE_URL;
  if(!url){
    console.error('DATABASE_URL not set in environment');
    process.exit(1);
  }
  const client = new Client({ connectionString: url });
  await client.connect();
  try{
    console.log('Ensuring tags column exists on posts...');
    await client.query(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS tags text[];`);
    console.log('Done');
  }catch(err){
    console.error('Migration failed', err);
    process.exit(2);
  }finally{
    await client.end();
  }
}

main();
