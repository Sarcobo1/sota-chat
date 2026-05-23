import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { commentsTable, usersTable, postsTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { uploadContent, deleteObject } from "../lib/b2";
import crypto from "crypto";

const router: IRouter = Router();

// Get comments for a post, model, or other entity
router.get("/comments", async (req, res) => {
  try {
    const { target_type, target_id } = req.query;
    
    // Validate required parameters
    if (!target_type || typeof target_type !== "string" || !target_type.trim()) {
      res.status(400).json({ error: "target_type is required and must be a non-empty string" });
      return;
    }

    if (!target_id || typeof target_id !== "string" || !target_id.trim()) {
      res.status(400).json({ error: "target_id is required and must be a non-empty string" });
      return;
    }

    // Validate target_type is post (for now)
    const validTargetTypes = ["post", "model", "paper", "news_item", "dataset", "benchmark_battle"];
    if (!validTargetTypes.includes(target_type)) {
      res.status(400).json({ error: `target_type '${target_type}' is not supported. Valid types: ${validTargetTypes.join(", ")}` });
      return;
    }

    // For now, only support posts
    if (target_type !== "post") {
      res.status(400).json({ error: `target_type '${target_type}' not yet supported` });
      return;
    }

    // Validate target_id is a valid number
    const targetIdNum = Number(target_id);
    if (isNaN(targetIdNum) || targetIdNum <= 0) {
      res.status(400).json({ error: "target_id must be a valid positive number" });
      return;
    }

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
      .where(eq(commentsTable.postId, targetIdNum))
      .orderBy(desc(commentsTable.createdAt))
      .limit(50);

    res.json({ items: comments, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get comments");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Create a comment on a post or other entity
router.post("/comments", async (req, res) => {
  try {
    const { content, targetType, targetId } = req.body;
    const authorId = (req as any).currentUserId || 1;

    // Validate required fields exist and are non-empty
    if (!content || typeof content !== "string" || !content.trim()) {
      res.status(400).json({ error: "content is required and must be a non-empty string" });
      return;
    }

    if (!targetType || typeof targetType !== "string" || !targetType.trim()) {
      res.status(400).json({ error: "targetType is required and must be a non-empty string" });
      return;
    }

    if (!targetId) {
      res.status(400).json({ error: "targetId is required" });
      return;
    }

    // Validate targetType is post (for now)
    const validTargetTypes = ["post", "model", "paper", "news_item", "dataset", "benchmark_battle"];
    if (!validTargetTypes.includes(targetType)) {
      res.status(400).json({ error: `targetType '${targetType}' is not supported. Valid types: ${validTargetTypes.join(", ")}` });
      return;
    }

    // For now, only support posts
    if (targetType !== "post") {
      res.status(400).json({ error: `targetType '${targetType}' not yet supported` });
      return;
    }

    // Validate targetId is a valid number
    const targetIdNum = Number(targetId);
    if (isNaN(targetIdNum) || targetIdNum <= 0) {
      res.status(400).json({ error: "targetId must be a valid positive number" });
      return;
    }

    const b2Key = `comments/${targetId}/${crypto.randomUUID()}.txt`;

    // Create comment in database first (INSTANT response)
    const [comment] = await db
      .insert(commentsTable)
      .values({
        content: content.trim(),
        authorId,
        postId: targetIdNum,
        b2Path: b2Key,
      })
      .returning();

    // Increment post's comment count
    await db
      .update(postsTable)
      .set({ commentsCount: sql`${postsTable.commentsCount} + 1` })
      .where(eq(postsTable.id, targetIdNum));

    // Fetch full comment with user details in single query (FIX N+1)
    const [fullComment] = await db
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
      .where(eq(commentsTable.id, comment.id));

    // Upload to B2 in background (DON'T AWAIT - non-blocking)
    uploadContent(b2Key, content).catch((err) => {
      req.log.error({ err, b2Key }, "Failed to upload comment to B2");
      // Silently fail - comment is already saved in DB
    });

    res.status(201).json(fullComment);
  } catch (err) {
    req.log.error({ err }, "Failed to create comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Delete a comment
router.delete("/comments/:id", async (req, res) => {
  try {
    const commentId = Number(req.params.id);
    const currentUserId = (req as any).currentUserId || 1;

    const [comment] = await db
      .select()
      .from(commentsTable)
      .where(eq(commentsTable.id, commentId))
      .limit(1);

    if (!comment) {
      res.status(404).json({ error: "Comment not found" });
      return;
    }

    if (comment.authorId !== currentUserId) {
      res.status(403).json({ error: "You can only delete your own comments" });
      return;
    }

    if (comment.b2Path) {
      await deleteObject(comment.b2Path);
    }

    await db.delete(commentsTable).where(eq(commentsTable.id, commentId));

    // Decrement post's comment count
    await db
      .update(postsTable)
      .set({ commentsCount: sql`${postsTable.commentsCount} - 1` })
      .where(eq(postsTable.id, comment.postId));

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Like a comment (simple implementation)
router.post("/comments/:id/like", async (req, res) => {
  try {
    const commentId = Number(req.params.id);

    const [comment] = await db
      .select()
      .from(commentsTable)
      .where(eq(commentsTable.id, commentId))
      .limit(1);

    if (!comment) {
      res.status(404).json({ error: "Comment not found" });
      return;
    }

    // For now, just increment likes count
    const newLikesCount = comment.likesCount + 1;
    await db.update(commentsTable).set({ likesCount: newLikesCount }).where(eq(commentsTable.id, commentId));

    res.json({ liked: true, likesCount: newLikesCount });
  } catch (err) {
    req.log.error({ err }, "Failed to like comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

