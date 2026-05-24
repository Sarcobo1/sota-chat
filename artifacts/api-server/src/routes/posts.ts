import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { postsTable, commentsTable, postLikesTable, usersTable, repostsTable, postViewsTable } from "@workspace/db";
import { eq, desc, and, sql } from "drizzle-orm";

const router: IRouter = Router();

router.post("/posts", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const { content, postType, imageUrl, tags, metadata } = req.body;

    if (!content?.trim()) {
      res.status(400).json({ error: "content is required" });
      return;
    }

    const mediaUrls = imageUrl ? [imageUrl] : [];

    const [post] = await db
      .insert(postsTable)
      .values({ 
        content: content.trim(), 
        mediaUrls, 
        postType: postType || "text", 
        authorId: currentUserId,
        tags: tags || [],
        metadata 
      })
      .returning();

    const [author] = await db
      .select({
        id: usersTable.id,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
        isVerified: usersTable.isVerified,
      })
      .from(usersTable)
      .where(eq(usersTable.id, currentUserId))
      .limit(1);

    res.status(201).json({
      id: String(post.id),
      authorId: String(post.authorId),
      author: author ? {
        id: String(author.id),
        username: author.username,
        displayName: author.displayName,
        avatarUrl: author.avatarUrl ?? null,
        isVerified: author.isVerified ?? false,
      } : undefined,
      postType: post.postType,
      content: post.content,
      tags: post.tags || [],
      imageUrl: (post.mediaUrls as string[])?.[0] ?? null,
      metadata: post.metadata,
      likeCount: post.likesCount,
      commentCount: post.commentsCount,
      repostsCount: post.repostsCount,
      viewCount: post.viewsCount,
      isLiked: false,
      isReposted: false,
      createdAt: post.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/posts/trending", async (req, res) => {
  try {
    const allPosts = await db.select({ tags: postsTable.tags }).from(postsTable);
    const counts: Record<string, number> = {};
    for (const post of allPosts) {
      if (post.tags && Array.isArray(post.tags)) {
        for (const tag of post.tags) {
          if (tag) {
            const cleanTag = tag.trim().toLowerCase();
            if (cleanTag) {
              counts[cleanTag] = (counts[cleanTag] || 0) + 1;
            }
          }
        }
      }
    }

    const sorted = Object.entries(counts)
      .map(([tag, count]) => ({
        tag: `#${tag}`,
        posts: count,
        change: `+${Math.floor(Math.random() * 50) + 10}%`
      }))
      .sort((a, b) => b.posts - a.posts)
      .slice(0, 10);

    const defaults = [
      { tag: "#gpt", posts: 1 },
      { tag: "#claude", posts: 1 },
      { tag: "#transformers", posts: 1 },
      { tag: "#lora", posts: 1 },
      { tag: "#papers", posts: 1 },
      { tag: "#mamba", posts: 1 }
    ];

    for (const d of defaults) {
      if (sorted.length >= 8) break;
      if (!sorted.find(x => x.tag.toLowerCase() === d.tag.toLowerCase())) {
        sorted.push({
          ...d,
          change: `+${Math.floor(Math.random() * 30) + 5}%`
        });
      }
    }

    res.json({ trending: sorted });
  } catch (err) {
    req.log.error({ err }, "Failed to get trending tags");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/posts/:id", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const postId = Number(req.params.id);
    
    const [post] = await db
      .select({
        id: postsTable.id,
        content: postsTable.content,
        mediaUrls: postsTable.mediaUrls,
        postType: postsTable.postType,
        likesCount: postsTable.likesCount,
        repostsCount: postsTable.repostsCount,
        commentsCount: postsTable.commentsCount,
        viewsCount: postsTable.viewsCount,
        createdAt: postsTable.createdAt,
        author: {
          id: usersTable.id,
          username: usersTable.username,
          displayName: usersTable.displayName,
          avatarUrl: usersTable.avatarUrl,
          isVerified: usersTable.isVerified,
        },
      })
      .from(postsTable)
      .innerJoin(usersTable, eq(postsTable.authorId, usersTable.id))
      .where(eq(postsTable.id, postId))
      .limit(1);

    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    const [userLike] = await db
      .select()
      .from(postLikesTable)
      .where(and(eq(postLikesTable.postId, postId), eq(postLikesTable.userId, currentUserId)))
      .limit(1);

    const [userRepost] = await db
      .select()
      .from(repostsTable)
      .where(and(eq(repostsTable.postId, postId), eq(repostsTable.userId, currentUserId)))
      .limit(1);

    res.json({
      ...post,
      isLiked: !!userLike,
      isReposted: !!userRepost,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/posts/:id/comments", async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const offset = Number(req.query.offset) || 0;

    const [post] = await db
      .select({ id: postsTable.id })
      .from(postsTable)
      .where(eq(postsTable.id, postId))
      .limit(1);

    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    const rows = await db
      .select({
        id: commentsTable.id,
        content: commentsTable.content,
        likesCount: commentsTable.likesCount,
        createdAt: commentsTable.createdAt,
        authorId: commentsTable.authorId,
        userId: usersTable.id,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
      })
      .from(commentsTable)
      .leftJoin(usersTable, eq(commentsTable.authorId, usersTable.id))
      .where(eq(commentsTable.postId, postId))
      .orderBy(desc(commentsTable.createdAt))
      .limit(limit)
      .offset(offset);

    const comments = rows
      .filter(r => r.userId !== null)
      .map(r => ({
        id: r.id,
        content: r.content,
        likesCount: r.likesCount,
        createdAt: r.createdAt,
        author: {
          id: r.userId!,
          username: r.username!,
          displayName: r.displayName!,
          avatarUrl: r.avatarUrl ?? null,
        },
      }));

    res.json({ comments, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get comments");
    res.status(500).json({ error: "Internal server error" });
  }
});

import { uploadContent, deleteObject } from "../lib/b2";
import crypto from "crypto";

router.delete("/posts/:id", async (req, res) => {
  try {
    const postId = Number(req.params.id);
    
    const post = await db.query.postsTable.findFirst({
      where: eq(postsTable.id, postId),
      with: {
        comments: true
      }
    });

    if (post) {
      if (post.mediaUrls && Array.isArray(post.mediaUrls)) {
        for (const url of post.mediaUrls) {
          const key = url.split("/").pop();
          if (key) await deleteObject(key);
        }
      }

      const comments = await db.select().from(commentsTable).where(eq(commentsTable.postId, postId));
      for (const comment of comments) {
        if (comment.b2Path) {
          await deleteObject(comment.b2Path);
        }
      }
    }

    await db.delete(postsTable).where(eq(postsTable.id, postId));
    
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/comments", async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const { content } = req.body;

    if (!content || typeof content !== "string" || !content.trim()) {
      res.status(400).json({ error: "content is required" });
      return;
    }

    if (content.trim().length > 1000) {
      res.status(400).json({ error: "content must be 1000 characters or less" });
      return;
    }

    const [post] = await db
      .select({ id: postsTable.id })
      .from(postsTable)
      .where(eq(postsTable.id, postId))
      .limit(1);

    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    const b2Key = `comments/${postId}/${crypto.randomUUID()}.txt`;

    const [comment] = await db
      .insert(commentsTable)
      .values({ 
        content: content.trim(), 
        authorId: currentUserId, 
        postId,
        b2Path: b2Key 
      })
      .returning();

    await db
      .update(postsTable)
      .set({ commentsCount: sql`${postsTable.commentsCount} + 1` })
      .where(eq(postsTable.id, postId));

    const [author] = await db
      .select({
        id: usersTable.id,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
      })
      .from(usersTable)
      .where(eq(usersTable.id, currentUserId))
      .limit(1);

    uploadContent(b2Key, content.trim()).catch(() => {});

    res.status(201).json({
      id: comment.id,
      content: comment.content,
      likesCount: comment.likesCount,
      createdAt: comment.createdAt,
      author: author ? {
        id: author.id,
        username: author.username,
        displayName: author.displayName,
        avatarUrl: author.avatarUrl ?? null,
      } : { id: currentUserId, username: "unknown", displayName: "Unknown", avatarUrl: null },
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/like", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const postId = Number(req.params.id);

    const [post] = await db
      .select({ id: postsTable.id, likesCount: postsTable.likesCount })
      .from(postsTable)
      .where(eq(postsTable.id, postId))
      .limit(1);

    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    const [existingLike] = await db
      .select()
      .from(postLikesTable)
      .where(and(eq(postLikesTable.postId, postId), eq(postLikesTable.userId, currentUserId)))
      .limit(1);

    if (existingLike) {
      await db
        .delete(postLikesTable)
        .where(and(eq(postLikesTable.postId, postId), eq(postLikesTable.userId, currentUserId)));

      const [updated] = await db
        .update(postsTable)
        .set({ likesCount: sql`GREATEST(${postsTable.likesCount} - 1, 0)` })
        .where(eq(postsTable.id, postId))
        .returning({ likesCount: postsTable.likesCount });

      res.json({ liked: false, likesCount: updated?.likesCount ?? 0 });
      return;
    }

    await db
      .insert(postLikesTable)
      .values({ postId, userId: currentUserId })
      .onConflictDoNothing();

    const [updated] = await db
      .update(postsTable)
      .set({ likesCount: sql`${postsTable.likesCount} + 1` })
      .where(eq(postsTable.id, postId))
      .returning({ likesCount: postsTable.likesCount });

    res.json({ liked: true, likesCount: updated?.likesCount ?? post.likesCount + 1 });
  } catch (err) {
    req.log.error({ err }, "Failed to toggle like");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/posts/:id/like", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const postId = Number(req.params.id);
    
    await db.delete(postLikesTable).where(and(eq(postLikesTable.postId, postId), eq(postLikesTable.userId, currentUserId)));
    
    const [updated] = await db
      .update(postsTable)
      .set({ likesCount: sql`GREATEST(${postsTable.likesCount} - 1, 0)` })
      .where(eq(postsTable.id, postId))
      .returning({ likesCount: postsTable.likesCount });
    
    res.json({ liked: false, likesCount: updated?.likesCount ?? 0 });
  } catch (err) {
    req.log.error({ err }, "Failed to unlike post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/view", async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const { sessionId, userId } = req.body;

    if (!sessionId) {
      res.status(400).json({ error: "sessionId is required" });
      return;
    }

    const [post] = await db
      .select({ id: postsTable.id, viewsCount: postsTable.viewsCount })
      .from(postsTable)
      .where(eq(postsTable.id, postId))
      .limit(1);

    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    const [existingView] = await db
      .select()
      .from(postViewsTable)
      .where(and(eq(postViewsTable.postId, postId), eq(postViewsTable.sessionId, sessionId)))
      .limit(1);

    if (existingView) {
      res.json({ alreadyCounted: true, viewsCount: post.viewsCount });
      return;
    }

    await db
      .insert(postViewsTable)
      .values({ postId, sessionId, userId: userId ?? null })
      .onConflictDoNothing();

    const [updated] = await db
      .update(postsTable)
      .set({ viewsCount: sql`${postsTable.viewsCount} + 1` })
      .where(eq(postsTable.id, postId))
      .returning({ viewsCount: postsTable.viewsCount });

    res.json({ alreadyCounted: false, viewsCount: updated?.viewsCount ?? post.viewsCount + 1 });
  } catch (err) {
    req.log.error({ err }, "Failed to record view");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/repost", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const postId = Number(req.params.id);
    
    await db.insert(repostsTable).values({ postId, userId: currentUserId }).onConflictDoNothing();
    
    await db.update(postsTable)
      .set({ repostsCount: sql`${postsTable.repostsCount} + 1` })
      .where(eq(postsTable.id, postId));
    
    res.json({ reposted: true });
  } catch (err) {
    req.log.error({ err }, "Failed to repost");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/posts/:id/repost", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const postId = Number(req.params.id);
    
    await db.delete(repostsTable).where(and(eq(repostsTable.postId, postId), eq(repostsTable.userId, currentUserId)));
    
    await db.update(postsTable)
      .set({ repostsCount: sql`GREATEST(${postsTable.repostsCount} - 1, 0)` })
      .where(eq(postsTable.id, postId));
    
    res.json({ reposted: false });
  } catch (err) {
    req.log.error({ err }, "Failed to remove repost");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/posts/:id/proof", async (req, res) => {
  try {
    const postId = Number(req.params.id);
    if (isNaN(postId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const { proofType, proofData, requiresProof } = req.body;

    const [post] = await db
      .update(postsTable)
      .set({
        proofType: proofType ?? null,
        proofData: proofData ?? null,
        requiresProof: requiresProof ?? true,
        updatedAt: new Date(),
      })
      .where(eq(postsTable.id, postId))
      .returning();

    if (!post) { res.status(404).json({ error: "Post not found" }); return; }
    res.json({ success: true, post });
  } catch (err) {
    req.log.error({ err }, "Failed to update proof");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/reproduced", async (req, res) => {
  try {
    const postId = Number(req.params.id);
    if (isNaN(postId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const [post] = await db
      .update(postsTable)
      .set({
        proofVerifiedCount: sql`${postsTable.proofVerifiedCount} + 1`,
        proofScore: sql`LEAST(${postsTable.proofScore} + 0.1, 1.0)`,
      })
      .where(eq(postsTable.id, postId))
      .returning();

    if (!post) { res.status(404).json({ error: "Post not found" }); return; }

    res.json({ success: true, proofVerifiedCount: post.proofVerifiedCount, proofScore: post.proofScore });
  } catch (err) {
    req.log.error({ err }, "Failed to mark reproduced");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
