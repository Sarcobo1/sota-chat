import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { postsTable, commentsTable, postLikesTable, usersTable, repostsTable } from "@workspace/db";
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

    // Check if current user has liked
    const [userLike] = await db
      .select()
      .from(postLikesTable)
      .where(and(eq(postLikesTable.postId, postId), eq(postLikesTable.userId, currentUserId)))
      .limit(1);

    // Check if current user has reposted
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
    const comments = await db
      .select({
        id: commentsTable.id,
        content: commentsTable.content,
        likesCount: commentsTable.likesCount,
        createdAt: commentsTable.createdAt,
        author: {
          id: usersTable.id,
          username: usersTable.username,
          displayName: usersTable.displayName,
          avatarUrl: usersTable.avatarUrl,
        },
      })
      .from(commentsTable)
      .innerJoin(usersTable, eq(commentsTable.authorId, usersTable.id))
      .where(eq(commentsTable.postId, Number(req.params.id)))
      .orderBy(desc(commentsTable.createdAt))
      .limit(50);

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
    
    // 1. Get post and its comments to find B2 paths
    const post = await db.query.postsTable.findFirst({
      where: eq(postsTable.id, postId),
      with: {
        comments: true
      }
    });

    if (post) {
      // 2. Delete post media from B2
      if (post.mediaUrls && Array.isArray(post.mediaUrls)) {
        for (const url of post.mediaUrls) {
          const key = url.split("/").pop();
          if (key) await deleteObject(key);
        }
      }

      // 3. Delete comments content from B2
      const comments = await db.select().from(commentsTable).where(eq(commentsTable.postId, postId));
      for (const comment of comments) {
        if (comment.b2Path) {
          await deleteObject(comment.b2Path);
        }
      }
    }

    // 4. Delete from DB (cascades to likes/comments)
    await db.delete(postsTable).where(eq(postsTable.id, postId));
    
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/comments", async (req, res) => {
  try {
    const { content, authorId } = req.body;
    const postId = Number(req.params.id);
    
    // Upload comment content to B2 as a backup/archive
    const b2Key = `comments/${postId}/${crypto.randomUUID()}.txt`;
    await uploadContent(b2Key, content);

    const [comment] = await db
      .insert(commentsTable)
      .values({ 
        content, 
        authorId, 
        postId,
        b2Path: b2Key 
      })
      .returning();
      
    res.status(201).json(comment);
  } catch (err) {
    req.log.error({ err }, "Failed to create comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/like", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const postId = Number(req.params.id);
    
    await db.insert(postLikesTable).values({ postId, userId: currentUserId }).onConflictDoNothing();
    
    // Increment likes_count
    const post = await db.query.postsTable.findFirst({ where: eq(postsTable.id, postId) });
    if (post) {
      await db.update(postsTable).set({ likesCount: post.likesCount + 1 }).where(eq(postsTable.id, postId));
    }
    
    res.json({ liked: true });
  } catch (err) {
    req.log.error({ err }, "Failed to like post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/posts/:id/like", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const postId = Number(req.params.id);
    
    await db.delete(postLikesTable).where(and(eq(postLikesTable.postId, postId), eq(postLikesTable.userId, currentUserId)));
    
    // Decrement likes_count
    const post = await db.query.postsTable.findFirst({ where: eq(postsTable.id, postId) });
    if (post && post.likesCount > 0) {
      await db.update(postsTable).set({ likesCount: post.likesCount - 1 }).where(eq(postsTable.id, postId));
    }
    
    res.json({ liked: false });
  } catch (err) {
    req.log.error({ err }, "Failed to unlike post");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/posts/:id/repost", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const postId = Number(req.params.id);
    
    // Insert into reposts table and increment counter in one operation
    await db.insert(repostsTable).values({ postId, userId: currentUserId }).onConflictDoNothing();
    
    // Increment reposts_count - use SQL to avoid extra query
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
    
    // Delete from reposts and decrement counter
    await db.delete(repostsTable).where(and(eq(repostsTable.postId, postId), eq(repostsTable.userId, currentUserId)));
    
    // Decrement reposts_count - use SQL to avoid extra query
    await db.update(postsTable)
      .set({ repostsCount: sql`GREATEST(${postsTable.repostsCount} - 1, 0)` })
      .where(eq(postsTable.id, postId));
    
    res.json({ reposted: false });
  } catch (err) {
    req.log.error({ err }, "Failed to remove repost");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
