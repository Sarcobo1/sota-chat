import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { notificationsTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/notifications", async (req, res) => {
  try {
    const userId = Number(req.query.userId || (req as any).user?.id);
    if (!userId) {
      res.status(400).json({ error: "userId is required" });
      return;
    }

    const rows = await db
      .select({
        id: notificationsTable.id,
        userId: notificationsTable.userId,
        type: notificationsTable.type,
        actorId: notificationsTable.actorId,
        actorUsername: usersTable.username,
        actorDisplayName: usersTable.displayName,
        actorAvatarUrl: usersTable.avatarUrl,
        entityType: notificationsTable.entityType,
        entityId: notificationsTable.entityId,
        message: notificationsTable.message,
        isRead: notificationsTable.isRead,
        createdAt: notificationsTable.createdAt,
      })
      .from(notificationsTable)
      .leftJoin(usersTable, eq(notificationsTable.actorId, usersTable.id))
      .where(eq(notificationsTable.userId, userId))
      .orderBy(desc(notificationsTable.createdAt))
      .limit(50);

    const notifications = rows.map(r => ({
      id: r.id,
      userId: r.userId,
      type: r.type,
      actor: r.actorDisplayName || r.actorUsername || "Someone",
      actorAvatarUrl: r.actorAvatarUrl,
      content: r.message || "interacted with your content",
      at: r.createdAt.toISOString(),
      isRead: r.isRead,
    }));

    res.json({ notifications, nextCursor: null, unreadCount: notifications.filter(n => !n.isRead).length });
  } catch (err) {
    req.log.error({ err }, "Failed to get notifications");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/notifications/read-all", async (req, res) => {
  try {
    const userId = Number(req.body.userId || (req as any).user?.id);
    if (!userId) {
      res.status(400).json({ error: "userId is required" });
      return;
    }

    await db
      .update(notificationsTable)
      .set({ isRead: true })
      .where(eq(notificationsTable.userId, userId));

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to mark notifications as read");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
