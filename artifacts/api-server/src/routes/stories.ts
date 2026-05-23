import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { storiesTable, usersTable } from "@workspace/db";
import { eq, desc, gt, sql } from "drizzle-orm";
import { getPresignedUploadUrl } from "../lib/b2";
import crypto from "crypto";

const router: IRouter = Router();

router.post("/stories/upload-url", async (req, res) => {
  try {
    const { mimeType } = req.body;
    if (!mimeType) {
      res.status(400).json({ error: "mimeType is required" });
      return;
    }

    const extension = mimeType.split("/")[1] || "bin";
    const key = `stories/${crypto.randomUUID()}.${extension}`;
    
    const { uploadUrl, publicUrl } = await getPresignedUploadUrl(key, mimeType);

    res.json({ uploadUrl, publicUrl });
  } catch (err) {
    req.log.error({ err }, "Failed to generate story upload URL");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/stories", async (req, res) => {
  try {
    const now = new Date();

    const rows = await db
      .select({
        storyId: storiesTable.id,
        authorId: storiesTable.authorId,
        mediaUrl: storiesTable.mediaUrl,
        mediaType: storiesTable.mediaType,
        caption: storiesTable.caption,
        modelId: storiesTable.modelId,
        viewsCount: storiesTable.viewsCount,
        expiresAt: storiesTable.expiresAt,
        createdAt: storiesTable.createdAt,
        userId: usersTable.id,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
        isVerified: usersTable.isVerified,
      })
      .from(storiesTable)
      .leftJoin(usersTable, eq(storiesTable.authorId, usersTable.id))
      .where(gt(storiesTable.expiresAt, now))
      .orderBy(desc(storiesTable.createdAt))
      .limit(50);

    const userMap = new Map<number, { user: object; stories: object[] }>();
    for (const row of rows) {
      // Skip if user data is missing (deleted user)
      if (!row.userId || !row.username) {
        continue;
      }

      if (!userMap.has(row.authorId)) {
        userMap.set(row.authorId, {
          user: {
            id: String(row.userId),
            username: row.username,
            displayName: row.displayName,
            avatarUrl: row.avatarUrl ?? null,
            isVerified: row.isVerified ?? false,
          },
          stories: [],
        });
      }
      userMap.get(row.authorId)!.stories.push({
        id: String(row.storyId),
        authorId: String(row.authorId),
        storyType: row.mediaType,
        mediaUrl: row.mediaUrl,
        mediaType: row.mediaType,
        caption: row.caption ?? null,
        modelId: row.modelId ?? null,
        viewCount: row.viewsCount,
        isExpired: false,
        expiresAt: row.expiresAt.toISOString(),
        createdAt: row.createdAt.toISOString(),
      });
    }

    const result = Array.from(userMap.values()).map(({ user, stories }) => ({
      user,
      stories,
      hasUnviewed: true,
    }));

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get stories");
    res.status(500).json({ error: "Internal server error", data: [] });
  }
});

router.post("/stories", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const { mediaUrl, mediaType, caption, storyType, modelId } = req.body;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // Validate mediaUrl is provided
    if (!mediaUrl) {
      res.status(400).json({ error: "mediaUrl is required" });
      return;
    }

    // Validate caption if provided
    if (caption !== undefined && caption !== null && typeof caption !== 'string') {
      res.status(400).json({ error: "caption must be a string" });
      return;
    }

    // Ensure user exists to prevent FK violation
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, currentUserId));
    if (!user) {
      await db.insert(usersTable).values({
        id: currentUserId,
        username: (req as any).user?.username || `user_${currentUserId}`,
        displayName: (req as any).user?.displayName || `User ${currentUserId}`
      }).onConflictDoNothing();
    }

    const [story] = await db
      .insert(storiesTable)
      .values({
        mediaUrl: mediaUrl || "https://picsum.photos/seed/new/800/1200",
        mediaType: mediaType || storyType || "image",
        caption: caption?.trim() || null,
        modelId: modelId ? Number(modelId) : null,
        duration: 5000,
        authorId: currentUserId,
        expiresAt,
      })
      .returning();

    res.status(201).json({
      id: String(story.id),
      authorId: String(story.authorId),
      storyType: story.mediaType,
      mediaUrl: story.mediaUrl,
      mediaType: story.mediaType,
      caption: story.caption,
      modelId: story.modelId,
      viewCount: story.viewsCount,
      isExpired: false,
      expiresAt: story.expiresAt.toISOString(),
      createdAt: story.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create story");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/stories/:id/view", async (req, res) => {
  try {
    await db
      .update(storiesTable)
      .set({ viewsCount: sql`${storiesTable.viewsCount} + 1` })
      .where(eq(storiesTable.id, Number(req.params.id)));
    res.json({ viewed: true });
  } catch (err) {
    req.log.error({ err }, "Failed to record story view");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
