import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { papersTable, paperLikesTable, usersTable, papersCacheTable, type PapersCache } from "@workspace/db";
import { desc, eq, or, and, ilike, inArray, sql, lt } from "drizzle-orm";
import { fetchArXivPapers } from "../lib/external-apis";

const router: IRouter = Router();

/**
 * Refresh papers from ArXiv API and cache
 */
router.post("/papers/refresh", async (req, res) => {
  try {
    const papers = await fetchArXivPapers("cat:cs.AI", 20);

    // Cache papers in database
    for (const paper of papers) {
      const existing = await db
        .select()
        .from(papersCacheTable)
        .where(eq(papersCacheTable.arxivId, paper.arxivId))
        .limit(1);

      if (existing.length === 0) {
        await db.insert(papersCacheTable).values({
          title: paper.title,
          abstract: paper.abstract,
          authors: paper.authors || [],
          arxivId: paper.arxivId,
          url: paper.url,
          pdfUrl: paper.pdfUrl,
          categories: paper.categories,
          tags: paper.tags,
          publishedDate: paper.publishedDate,
          fetchedAt: new Date(),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour TTL
        });
      }
    }

    res.json({
      success: true,
      papersCount: papers.length,
      message: "Papers refreshed and cached successfully",
    });
  } catch (err) {
    req.log.error({ err }, "Failed to refresh papers");
    res.status(500).json({ error: "Failed to refresh papers from ArXiv" });
  }
});

/**
 * Get cached papers from Supabase (fast)
 */
router.get("/papers/cached", async (req, res) => {
  try {
    const { limit: lim, sort, tags } = req.query;
    const limit = Math.min(Number(lim) || 20, 50);

  let query: any = db.select().from(papersCacheTable);
    if (tags) {
      const tagArray = String(tags).split(",");
      query = query.where(
        or(...tagArray.map((tag) => sql`${tag} = ANY(${papersCacheTable.tags})`))
      );
    }

    // Sort
    const sortBy = String(sort || "recent");
    if (sortBy === "trending") {
      // Order by recently fetched
      query = query.orderBy(desc(papersCacheTable.fetchedAt));
    } else {
      query = query.orderBy(desc(papersCacheTable.publishedDate));
    }

  const papers: PapersCache[] = await (query as any).limit(limit);

  const papersWithStatus = papers.map((paper: PapersCache) => ({
      id: `cache-${paper.id}`,
      title: paper.title,
      abstract: paper.abstract,
      authors: paper.authors || [],
      url: paper.url,
      pdfUrl: paper.pdfUrl,
      arxivId: paper.arxivId,
      tags: paper.tags || [],
      likesCount: 0,
      viewsCount: 0,
      publishedAt: paper.publishedDate?.toISOString(),
      isLiked: false,
      isCached: true,
      fetchedAt: paper.fetchedAt?.toISOString(),
    }));

    res.json({ papers: papersWithStatus, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get cached papers");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get papers with sorting and filtering
router.get("/papers", async (req, res) => {
  try {
    const { limit: lim, sort, tags, search } = req.query;
    const limit = Math.min(Number(lim) || 20, 50);
    const currentUserId = (req as any).user?.id;

    let query: any = db.select().from(papersTable);

    // Filter by search
    if (search) {
      query = query.where(
        or(
          ilike(papersTable.title, `%${search}%`),
          ilike(papersTable.abstract, `%${search}%`)
        )
      );
    }

    // Filter by tags
    if (tags) {
      const tagArray = String(tags).split(",");
      query = query.where(
        or(...tagArray.map(tag => sql`${tag} = ANY(${papersTable.tags})`))
      );
    }

    // Sort
    const sortBy = String(sort || "recent");
    if (sortBy === "likes") {
      query = query.orderBy(desc(papersTable.likesCount));
    } else if (sortBy === "views") {
      query = query.orderBy(desc(papersTable.viewsCount));
    } else {
      query = query.orderBy(desc(papersTable.publishedAt));
    }

    const papers = await query.limit(limit);

    // Add isLiked status if user is authenticated
    let papersWithStatus = papers;
    if (currentUserId) {
      const userLikes = await db
        .select({ paperId: paperLikesTable.paperId })
        .from(paperLikesTable)
        .where(eq(paperLikesTable.userId, currentUserId));

      const likedPaperIds = new Set(userLikes.map(like => like.paperId));
      papersWithStatus = papers.map((paper: any) => ({
        ...paper,
        isLiked: likedPaperIds.has(paper.id),
      }));
    }

    res.json({ papers: papersWithStatus, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get papers");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get trending papers
router.get("/papers/trending", async (req, res) => {
  try {
    const { limit: lim } = req.query;
    const limit = Math.min(Number(lim) || 10, 50);

    const papers = await db
      .select()
      .from(papersTable)
      .orderBy(
        desc(papersTable.likesCount),
        desc(papersTable.viewsCount)
      )
      .limit(limit);

    res.json({ papers, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get trending papers");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get papers by category/tag
router.get("/papers/by-tag/:tag", async (req, res) => {
  try {
    const { tag } = req.params;
    const { limit: lim } = req.query;
    const limit = Math.min(Number(lim) || 20, 50);

    const papers = await db
      .select()
      .from(papersTable)
      .where(sql`${tag} = ANY(${papersTable.tags})`)
      .orderBy(desc(papersTable.publishedAt))
      .limit(limit);

    res.json({ papers, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get papers by tag");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Create paper
router.post("/papers", async (req, res) => {
  try {
    const { title, abstract, authors, url, arxivId, pdfUrl, tags, publishedAt } = req.body;

    const [paper] = await db
      .insert(papersTable)
      .values({ title, abstract, authors: authors || [], url, arxivId, pdfUrl, tags, publishedAt: publishedAt ? new Date(publishedAt) : null })
      .returning();

    res.status(201).json(paper);
  } catch (err) {
    req.log.error({ err }, "Failed to create paper");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Like paper
router.post("/papers/:id/like", async (req, res) => {
  try {
    const reqAny = req as any;
    if (!reqAny.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const paperId = Number(req.params.id);
    const currentUserId = reqAny.user.id;

    // Check if already liked
    const existing = await db
      .select()
      .from(paperLikesTable)
      .where(and(
        eq(paperLikesTable.paperId, paperId),
        eq(paperLikesTable.userId, currentUserId)
      ))
      .limit(1);

    if (existing.length > 0) {
      res.status(400).json({ error: "Already liked" });
      return;
    }

    // Add like and increment count
    await db.insert(paperLikesTable).values({ paperId, userId: currentUserId });
    await db.update(papersTable)
      .set({ likesCount: sql`${papersTable.likesCount} + 1` })
      .where(eq(papersTable.id, paperId));

    res.json({ liked: true });
  } catch (err) {
    req.log.error({ err }, "Failed to like paper");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Unlike paper
router.delete("/papers/:id/like", async (req, res) => {
  try {
    const reqAny = req as any;
    if (!reqAny.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const paperId = Number(req.params.id);
    const currentUserId = reqAny.user.id;

    // Remove like
    await db.delete(paperLikesTable)
      .where(and(
        eq(paperLikesTable.paperId, paperId),
        eq(paperLikesTable.userId, currentUserId)
      ));

    // Decrement count
    await db.update(papersTable)
      .set({ likesCount: sql`${papersTable.likesCount} - 1` })
      .where(eq(papersTable.id, paperId));

    res.json({ liked: false });
  } catch (err) {
    req.log.error({ err }, "Failed to unlike paper");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
