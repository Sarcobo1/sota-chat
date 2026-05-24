import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { commentsTable, usersTable, postsTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { uploadContent, deleteObject } from "../lib/b2";
import crypto from "crypto";

const router: IRouter = Router();

router.get("/comments", async (req, res) => {
  try {
    const { target_type, target_id } = req.query;
    
    if (!target_type || typeof target_type !== "string" || !target_type.trim()) {
      res.status(400).json({ error: "target_type is required and must be a non-empty string" });
      return;
    }

    if (!target_id || typeof target_id !== "string" || !target_id.trim()) {
      res.status(400).json({ error: "target_id is required and must be a non-empty string" });
      return;
    }

    const validTargetTypes = ["post", "model", "paper", "news_item", "dataset", "benchmark_battle"];
    if (!validTargetTypes.includes(target_type)) {
      res.status(400).json({ error: `target_type '${target_type}' is not supported. Valid types: ${validTargetTypes.join(", ")}` });
      return;
    }

    if (target_type !== "post") {
      res.status(400).json({ error: `target_type '${target_type}' not yet supported` });
      return;
    }

    const targetIdNum = Number(target_id);
    if (isNaN(targetIdNum) || targetIdNum <= 0) {
      res.status(400).json({ error: "target_id must be a valid positive number" });
      return;
    }

    const rows = await db
      .select({
        id: commentsTable.id,
        content: commentsTable.content,
        likesCount: commentsTable.likesCount,
        createdAt: commentsTable.createdAt,
        userId: usersTable.id,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
      })
      .from(commentsTable)
      .leftJoin(usersTable, eq(commentsTable.authorId, usersTable.id))
      .where(eq(commentsTable.postId, targetIdNum))
      .orderBy(desc(commentsTable.createdAt))
      .limit(50);

    const items = rows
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

    res.json({ items, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get comments");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/comments", async (req, res) => {
  try {
    const { content, targetType, targetId } = req.body;
    const authorId = (req as any).currentUserId || 1;

    if (!content || typeof content !== "string" || !content.trim()) {
      res.status(400).json({ error: "content is required and must be a non-empty string" });
      return;
    }

    if (content.trim().length > 1000) {
      res.status(400).json({ error: "content must be 1000 characters or less" });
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

    const validTargetTypes = ["post", "model", "paper", "news_item", "dataset", "benchmark_battle"];
    if (!validTargetTypes.includes(targetType)) {
      res.status(400).json({ error: `targetType '${targetType}' is not supported. Valid types: ${validTargetTypes.join(", ")}` });
      return;
    }

    if (targetType !== "post") {
      res.status(400).json({ error: `targetType '${targetType}' not yet supported` });
      return;
    }

    const targetIdNum = Number(targetId);
    if (isNaN(targetIdNum) || targetIdNum <= 0) {
      res.status(400).json({ error: "targetId must be a valid positive number" });
      return;
    }

    const [post] = await db
      .select({ id: postsTable.id })
      .from(postsTable)
      .where(eq(postsTable.id, targetIdNum))
      .limit(1);

    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    const b2Key = `comments/${targetId}/${crypto.randomUUID()}.txt`;

    const [comment] = await db
      .insert(commentsTable)
      .values({
        content: content.trim(),
        authorId,
        postId: targetIdNum,
        b2Path: b2Key,
      })
      .returning();

    await db
      .update(postsTable)
      .set({ commentsCount: sql`${postsTable.commentsCount} + 1` })
      .where(eq(postsTable.id, targetIdNum));

    const [fullComment] = await db
      .select({
        id: commentsTable.id,
        content: commentsTable.content,
        likesCount: commentsTable.likesCount,
        createdAt: commentsTable.createdAt,
        userId: usersTable.id,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
      })
      .from(commentsTable)
      .leftJoin(usersTable, eq(commentsTable.authorId, usersTable.id))
      .where(eq(commentsTable.id, comment.id));

    uploadContent(b2Key, content.trim()).catch(() => {});

    res.status(201).json({
      id: fullComment?.id ?? comment.id,
      content: fullComment?.content ?? comment.content,
      likesCount: fullComment?.likesCount ?? 0,
      createdAt: fullComment?.createdAt ?? comment.createdAt,
      author: fullComment?.userId ? {
        id: fullComment.userId,
        username: fullComment.username!,
        displayName: fullComment.displayName!,
        avatarUrl: fullComment.avatarUrl ?? null,
      } : { id: authorId, username: "unknown", displayName: "Unknown", avatarUrl: null },
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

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
      deleteObject(comment.b2Path).catch(() => {});
    }

    await db.delete(commentsTable).where(eq(commentsTable.id, commentId));

    await db
      .update(postsTable)
      .set({ commentsCount: sql`GREATEST(${postsTable.commentsCount} - 1, 0)` })
      .where(eq(postsTable.id, comment.postId));

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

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

    const newLikesCount = comment.likesCount + 1;
    await db.update(commentsTable).set({ likesCount: newLikesCount }).where(eq(commentsTable.id, commentId));

    res.json({ liked: true, likesCount: newLikesCount });
  } catch (err) {
    req.log.error({ err }, "Failed to like comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
