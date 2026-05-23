const { db, postsTable } = require("@workspace/db");

async function clearPosts() {
  try {
    console.log("🗑️ Clearing all posts from database...");
    const result = await db.delete(postsTable);
    console.log("✅ All posts deleted successfully");
    
    // Verify
    const remaining = await db.select().from(postsTable);
    console.log(`📊 Remaining posts in database: ${remaining.length}`);
    process.exit(0);
  } catch (error) {
    console.error("❌ Error clearing posts:", error);
    process.exit(1);
  }
}

clearPosts();
