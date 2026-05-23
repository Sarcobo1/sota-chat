import { Router, type IRouter } from "express";
import { fetchNewsFromRSS, cacheNewsArticles } from "../lib/external-apis";
import { db, newsCacheTable, newsTable, newsLikesTable, newsCommentsTable, newsRepostsTable, usersTable, postsTable, type Post } from "@workspace/db";
import { desc, eq, and, sql } from "drizzle-orm";

const router: IRouter = Router();

/**
 * Refresh news from RSS feeds and cache
 * Can be called by cron job every 15 minutes
 */
router.post("/news/refresh", async (req, res) => {
  try {
    // Fetch from RSS feeds
    const articles = await fetchNewsFromRSS();
    
    // Cache the articles
    await cacheNewsArticles(articles);
    
    res.json({ 
      success: true, 
      articlesCount: articles.length,
      message: "News refreshed and cached successfully"
    });
  } catch (err) {
    req.log.error({ err }, "Failed to refresh news");
    res.status(500).json({ error: "Failed to refresh news from RSS feeds" });
  }
});

/**
 * Get cached news from Supabase (fast)
 */
router.get("/news/cached", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 10, 50);
    const offset = Number(req.query.offset) || 0;
    const sort = req.query.sort || "published"; // published or fetched
    const currentUserId = (req as any).currentUserId as number | undefined;

    let query = db.select().from(newsCacheTable);

    if (sort === "published") {
      query = query.orderBy(desc(newsCacheTable.publishedAt)) as any;
    } else {
      query = query.orderBy(desc(newsCacheTable.fetchedAt)) as any;
    }

    const cached = await (query as any)
      .limit(limit)
      .offset(offset);

    const items = cached.map((item: any) => ({
      id: `cache-${item.id}`,
      sourceName: item.source,
      originalUrl: item.url,
      title: item.title,
      shortSummary: item.description,
      imageUrl: item.imageUrl,
      publishedAt: item.publishedAt?.toISOString(),
      category: ["news"],
      likeCount: 0,
      commentCount: 0,
      repostCount: 0,
      isLiked: false,
      isCached: true,
      fetchedAt: item.fetchedAt?.toISOString(),
    }));

    res.json({ items, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get cached news");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/news", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 10, 50);
    const offset = Number(req.query.offset) || 0;
    const sort = req.query.sort || "popularity"; // newest or popularity
    const currentUserId = (req as any).currentUserId as number | undefined;
    
    let query = db
      .select()
      .from(newsTable);

    if (sort === "popularity") {
      query = query.orderBy(desc(newsTable.publishedAt), desc(newsTable.createdAt)) as any;
    } else {
      query = query.orderBy(desc(newsTable.publishedAt)) as any;
    }

    const news = await (query as any)
      .limit(limit)
      .offset(offset);
    
    // Get user likes if authenticated
    const userLikes = currentUserId ? await db
      .select({ newsId: newsLikesTable.newsId })
      .from(newsLikesTable)
      .where(eq(newsLikesTable.userId, currentUserId))
    : [];
    
    const userLikesSet = new Set(userLikes.map(l => l.newsId));
      
    const items = news.map((n: any) => ({
      id: String(n.id),
      sourceName: n.sourceName,
      originalUrl: n.url,
      title: n.title,
      shortSummary: n.content,
      imageUrl: n.imageUrl || `https://picsum.photos/seed/news-${n.id}/400/300`,
      publishedAt: n.publishedAt.toISOString(),
      category: [],
      likeCount: n.likesCount,
      commentCount: n.commentsCount,
      repostCount: n.repostsCount,
      isLiked: userLikesSet.has(n.id),
      fetchedAt: n.createdAt.toISOString()
    }));
      
    res.json({ items, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get news");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get a specific news item with details
router.get("/news/:id", async (req, res) => {
  try {
    const newsId = Number(req.params.id);
    const currentUserId = (req as any).currentUserId as number | undefined;
    
    const [news] = await db
      .select()
      .from(newsTable)
      .where(eq(newsTable.id, newsId));
    
    if (!news) {
      res.status(404).json({ error: "News not found" });
      return;
    }
    
    // Check if liked by current user
    let isLiked = false;
    if (currentUserId) {
      const [like] = await db
        .select()
        .from(newsLikesTable)
        .where(and(eq(newsLikesTable.newsId, newsId), eq(newsLikesTable.userId, currentUserId)))
        .limit(1);
      isLiked = !!like;
    }
    
    res.json({
      id: String(news.id),
      sourceName: news.sourceName,
      originalUrl: news.url,
      title: news.title,
      shortSummary: news.content,
      imageUrl: news.imageUrl || `https://picsum.photos/seed/news-${news.id}/400/300`,
      publishedAt: news.publishedAt.toISOString(),
      category: [],
      likeCount: news.likesCount,
      commentCount: news.commentsCount,
      repostCount: news.repostsCount,
      isLiked,
      fetchedAt: news.createdAt.toISOString()
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get news");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Like a news item
router.post("/news/:id/like", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number;
    if (!currentUserId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const newsId = Number(req.params.id);

    // Check if already liked
    const [existing] = await db
      .select()
      .from(newsLikesTable)
      .where(and(eq(newsLikesTable.newsId, newsId), eq(newsLikesTable.userId, currentUserId)))
      .limit(1);

    if (existing) {
      res.status(400).json({ error: "Already liked" });
      return;
    }

    await db.insert(newsLikesTable).values({ newsId, userId: currentUserId });
    await db.update(newsTable)
      .set({ likesCount: sql`${newsTable.likesCount} + 1` })
      .where(eq(newsTable.id, newsId));

    res.json({ liked: true });
  } catch (err) {
    req.log.error({ err }, "Failed to like news");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Unlike a news item
router.delete("/news/:id/like", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number;
    if (!currentUserId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const newsId = Number(req.params.id);

    await db.delete(newsLikesTable)
      .where(and(eq(newsLikesTable.newsId, newsId), eq(newsLikesTable.userId, currentUserId)));

    // Decrement likes_count
    const news = await db.query.newsTable.findFirst({ where: eq(newsTable.id, newsId) });
    if (news && news.likesCount > 0) {
      await db.update(newsTable)
        .set({ likesCount: news.likesCount - 1 })
        .where(eq(newsTable.id, newsId));
    }

    res.json({ liked: false });
  } catch (err) {
    req.log.error({ err }, "Failed to unlike news");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get comments on a news item
router.get("/news/:id/comments", async (req, res) => {
  try {
    const newsId = Number(req.params.id);
    
    const comments = await db
      .select({
        id: newsCommentsTable.id,
        content: newsCommentsTable.content,
        likesCount: newsCommentsTable.likesCount,
        createdAt: newsCommentsTable.createdAt,
        author: {
          id: usersTable.id,
          username: usersTable.username,
          displayName: usersTable.displayName,
          avatarUrl: usersTable.avatarUrl,
        },
      })
      .from(newsCommentsTable)
      .innerJoin(usersTable, eq(newsCommentsTable.authorId, usersTable.id))
      .where(eq(newsCommentsTable.newsId, newsId))
      .orderBy(desc(newsCommentsTable.createdAt))
      .limit(50);

    res.json({ comments, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get comments");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Create a comment on a news item
router.post("/news/:id/comments", async (req, res) => {
  try {
    const { content } = req.body;
    const newsId = Number(req.params.id);
    const authorId = (req as any).currentUserId as number;

    if (!authorId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!content?.trim()) {
      res.status(400).json({ error: "Content is required" });
      return;
    }

    const [comment] = await db
      .insert(newsCommentsTable)
      .values({
        newsId,
        authorId,
        content: content.trim(),
      })
      .returning();

    // Increment comment count on news
    const news = await db.query.newsTable.findFirst({ where: eq(newsTable.id, newsId) });
    if (news) {
      await db.update(newsTable)
        .set({ commentsCount: news.commentsCount + 1 })
        .where(eq(newsTable.id, newsId));
    }

    res.status(201).json(comment);
  } catch (err) {
    req.log.error({ err }, "Failed to create comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Like a comment on a news item
router.post("/news/comments/:commentId/like", async (req, res) => {
  try {
    const commentId = Number(req.params.commentId);
    
    const [comment] = await db
      .select()
      .from(newsCommentsTable)
      .where(eq(newsCommentsTable.id, commentId))
      .limit(1);

    if (!comment) {
      res.status(404).json({ error: "Comment not found" });
      return;
    }

    const newLikesCount = comment.likesCount + 1;
    await db.update(newsCommentsTable)
      .set({ likesCount: newLikesCount })
      .where(eq(newsCommentsTable.id, commentId));

    res.json({ liked: true, likesCount: newLikesCount });
  } catch (err) {
    req.log.error({ err }, "Failed to like comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Share a news item as a post
router.post("/news/:id/repost", async (req, res) => {
  try {
    const newsId = Number(req.params.id);
    const userId = (req as any).currentUserId as number;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Get the news item
    const [news] = await db
      .select()
      .from(newsTable)
      .where(eq(newsTable.id, newsId));

    if (!news) {
      res.status(404).json({ error: "News not found" });
      return;
    }

    // Create a post from the news item
    const mediaUrls = news.imageUrl ? [news.imageUrl] : [];
    
    const [post] = await db
      .insert(postsTable)
      .values({
        authorId: userId,
        content: `📰 ${news.title}\n\n${news.content}`,
        mediaUrls,
        postType: "news",
        metadata: {
          type: "news",
          title: news.title,
          url: news.url,
        },
      })
      .returning();

    // Record the repost
    await db.insert(newsRepostsTable).values({
      newsId,
      userId,
    }).onConflictDoNothing();

    // Increment repost count
    await db.update(newsTable)
      .set({ repostsCount: sql`${newsTable.repostsCount} + 1` })
      .where(eq(newsTable.id, newsId));

    res.status(201).json({ postId: post.id, newsId });
  } catch (err) {
    req.log.error({ err }, "Failed to repost news");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
