import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { notificationsTable, usersTable, userStreaksTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const router: IRouter = Router();

router.post("/challenges/issue", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const challengerId = (req as any).user.id;
    const targetUserId = Number(req.body.targetUserId);
    const challengeTitle = String(req.body.challengeTitle || "Daily benchmark challenge");
    const challengeDescription = String(req.body.challengeDescription || "Complete the public benchmark challenge today.");

    if (!targetUserId || targetUserId === challengerId) {
      res.status(400).json({ error: "Invalid target user" });
      return;
    }

    const [targetUser] = await db
      .select({ id: usersTable.id, username: usersTable.username, displayName: usersTable.displayName })
      .from(usersTable)
      .where(eq(usersTable.id, targetUserId));

    if (!targetUser) {
      res.status(404).json({ error: "Target user not found" });
      return;
    }

    const actorName = (req as any).user.displayName || (req as any).user.username || "A challenger";
    const message = `${actorName} has issued a public benchmark challenge: ${challengeTitle}. ${challengeDescription}`;

    const [notification] = await db
      .insert(notificationsTable)
      .values({
        userId: targetUserId,
        type: "challenge",
        actorId: challengerId,
        entityType: "challenge",
        entityId: 0,
        message,
        isRead: false,
      })
      .returning();

    res.status(201).json({ challengeId: notification.id, notification });
  } catch (err) {
    req.log.error({ err }, "Failed to issue challenge");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/challenges/unanswered", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const challenges = await db
      .select()
      .from(notificationsTable)
      .where(and(
        eq(notificationsTable.userId, (req as any).user.id),
        eq(notificationsTable.type, "challenge"),
        eq(notificationsTable.isRead, false),
      ))
      .orderBy(desc(notificationsTable.createdAt));

    res.json({ challenges });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch unanswered challenges");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/challenges/:id/verify", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const challengeId = Number(req.params.id);
    if (!challengeId) {
      res.status(400).json({ error: "Invalid challenge id" });
      return;
    }

    const [challenge] = await db
      .select()
      .from(notificationsTable)
      .where(and(
        eq(notificationsTable.id, challengeId),
        eq(notificationsTable.userId, (req as any).user.id),
        eq(notificationsTable.type, "challenge"),
      ));

    if (!challenge) {
      res.status(404).json({ error: "Challenge not found" });
      return;
    }

    const now = new Date();
    const [existingStreak] = await db
      .select()
      .from(userStreaksTable)
      .where(eq(userStreaksTable.userId, (req as any).user.id));

    let currentStreak = 1;
    if (existingStreak?.lastChallengeDate) {
      const gapMs = now.getTime() - new Date(existingStreak.lastChallengeDate).getTime();
      currentStreak = gapMs <= 36 * 60 * 60 * 1000 ? existingStreak.currentStreak + 1 : 1;
    }

    const [streak] = existingStreak
      ? await db
          .update(userStreaksTable)
          .set({
            currentStreak,
            lastChallengeDate: now,
            updatedAt: now,
          })
          .where(eq(userStreaksTable.id, existingStreak.id))
          .returning()
      : await db
          .insert(userStreaksTable)
          .values({
            userId: (req as any).user.id,
            currentStreak,
            lastChallengeDate: now,
            updatedAt: now,
          })
          .returning();

    await db
      .update(notificationsTable)
      .set({ isRead: true })
      .where(eq(notificationsTable.id, challengeId));

    res.json({
      verified: true,
      streak: streak,
      currentStreak,
      lastChallengeDate: now,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to verify challenge");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
