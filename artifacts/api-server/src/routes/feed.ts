import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { postsTable, usersTable, postLikesTable, repostsTable } from "@workspace/db";
import { desc, eq, and, or, inArray, sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/feed", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const limit = Math.min(Number(req.query.limit) || 20, 50);

    const rows = await db
      .select({
        id: postsTable.id,
        authorId: postsTable.authorId,
        content: postsTable.content,
        mediaUrls: postsTable.mediaUrls,
        postType: postsTable.postType,
        likesCount: postsTable.likesCount,
        repostsCount: postsTable.repostsCount,
        commentsCount: postsTable.commentsCount,
        viewsCount: postsTable.viewsCount,
        metadata: postsTable.metadata,
        createdAt: postsTable.createdAt,
        userId: usersTable.id,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
        isVerified: usersTable.isVerified,
      })
      .from(postsTable)
      .innerJoin(usersTable, eq(postsTable.authorId, usersTable.id))
      .orderBy(desc(postsTable.createdAt))
      .limit(limit);

      // If tags filter provided, apply server-side filtering
      const { tags } = req.query;
      let filteredRows = rows;
      if (tags) {
        const tagArray = String(tags).split(",").map(t => t.trim()).filter(Boolean);
        if (tagArray.length > 0) {
          // fetch posts that match any of the tags
          filteredRows = await db
            .select({
              id: postsTable.id,
              authorId: postsTable.authorId,
              content: postsTable.content,
              mediaUrls: postsTable.mediaUrls,
              postType: postsTable.postType,
              likesCount: postsTable.likesCount,
              repostsCount: postsTable.repostsCount,
              commentsCount: postsTable.commentsCount,
              viewsCount: postsTable.viewsCount,
              metadata: postsTable.metadata,
              createdAt: postsTable.createdAt,
              userId: usersTable.id,
              username: usersTable.username,
              displayName: usersTable.displayName,
              avatarUrl: usersTable.avatarUrl,
              isVerified: usersTable.isVerified,
            })
            .from(postsTable)
            .innerJoin(usersTable, eq(postsTable.authorId, usersTable.id))
            .where(or(...tagArray.map(tag => sql`${tag} = ANY(${postsTable.tags})`)))
            .orderBy(desc(postsTable.createdAt))
            .limit(limit);
        }
      }

    // Get user's likes and reposts
    const userLikes = await db
      .select({ postId: postLikesTable.postId })
      .from(postLikesTable)
      .where(eq(postLikesTable.userId, currentUserId));
    
    const userReposts = await db
      .select({ postId: repostsTable.postId })
      .from(repostsTable)
      .where(eq(repostsTable.userId, currentUserId));

    const likedPostIds = new Set(userLikes.map(l => l.postId));
    const repostedPostIds = new Set(userReposts.map(r => r.postId));

    const items = filteredRows.map((r) => ({
      id: String(r.id),
      authorId: String(r.authorId),
      author: {
        id: String(r.userId),
        username: r.username,
        displayName: r.displayName,
        avatarUrl: r.avatarUrl ?? null,
        isVerified: r.isVerified ?? false,
      },
      postType: r.postType,
      content: r.content,
      imageUrl: (r.mediaUrls as string[])?.[0] ?? null,
      metadata: r.metadata,
      likeCount: r.likesCount,
      commentCount: r.commentsCount,
      repostsCount: r.repostsCount,
      viewCount: r.viewsCount,
      isLiked: likedPostIds.has(r.id),
      isReposted: repostedPostIds.has(r.id),
      createdAt: r.createdAt.toISOString(),
    }));

    res.json({ items, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get feed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
