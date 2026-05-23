import { db, postsTable } from "@workspace/db";

async function clearPosts() {
  try {
    console.log("🗑️ Clearing all posts from database...");
    await db.delete(postsTable);
    console.log("✅ All posts deleted");
    
    // Verify
    const remaining = await db.select().from(postsTable);
    console.log(`📊 Remaining posts: ${remaining.length}`);
    process.exit(0);
  } catch (error) {
    console.error("❌ Error clearing posts:", error);
    process.exit(1);
  }
}

clearPosts();
