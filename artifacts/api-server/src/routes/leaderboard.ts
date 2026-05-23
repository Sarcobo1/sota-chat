import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, userStreaksTable, modelReputationTable, notificationsTable } from "@workspace/db";
import { eq, sql, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/leaderboard/global", async (req, res) => {
  try {
    const rows = await db
      .select({
        userId: usersTable.id,
        username: usersTable.username,
        displayName: usersTable.displayName,
        streak: userStreaksTable.currentStreak,
        lastChallengeDate: userStreaksTable.lastChallengeDate,
        reputationScore: sql`coalesce(sum(${modelReputationTable.reputationScore}), 0)`,
      })
      .from(usersTable)
      .leftJoin(userStreaksTable, eq(userStreaksTable.userId, usersTable.id))
      .leftJoin(modelReputationTable, eq(modelReputationTable.developerId, usersTable.id))
      .groupBy(
        usersTable.id,
        usersTable.username,
        usersTable.displayName,
        userStreaksTable.currentStreak,
        userStreaksTable.lastChallengeDate,
      );

    const leaderboard = rows
      .map((row) => {
        const streak = row.streak ?? 0;
        const lastChallengeDate = row.lastChallengeDate ? new Date(row.lastChallengeDate) : null;
        const baseScore = streak * 12 + Number(row.reputationScore ?? 0);
        let decayFactor = 1;

        if (!lastChallengeDate) {
          decayFactor = 0.75;
        } else {
          const now = Date.now();
          const daysSince = (now - lastChallengeDate.getTime()) / (1000 * 60 * 60 * 24);
          if (daysSince > 7) {
            decayFactor = Math.max(0.5, 1 - (daysSince - 7) * 0.08);
          }
        }

        return {
          userId: row.userId,
          username: row.username,
          displayName: row.displayName,
          streak,
          reputationScore: Number(row.reputationScore ?? 0),
          lastChallengeDate,
          decayFactor: Number(decayFactor.toFixed(2)),
          effectiveScore: Math.round(baseScore * decayFactor),
        };
      })
      .sort((a, b) => b.effectiveScore - a.effectiveScore)
      .slice(0, 20);

    res.json({ leaderboard, generatedAt: new Date().toISOString() });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch global leaderboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/alerts/breaking", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const title = String(req.body.title || "Breaking Model Alert");
    const summary = String(req.body.summary || "A high-priority headline has emerged in the model arena.");
    const banner = {
      type: "breaking_alert",
      message: `${title}: ${summary}`,
      timestamp: new Date().toISOString(),
    };

    const users = await db.select({ id: usersTable.id }).from(usersTable);
    if (users.length > 0) {
      await db.insert(notificationsTable).values(
        users.map((user) => ({
          userId: user.id,
          type: "breaking_alert",
          actorId: (req as any).user.id,
          entityType: "alert",
          entityId: null,
          message: banner.message,
          isRead: false,
        })),
      );
    }

    res.status(201).json({ success: true, injected: users.length, banner });
  } catch (err) {
    req.log.error({ err }, "Failed to inject breaking alert");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
