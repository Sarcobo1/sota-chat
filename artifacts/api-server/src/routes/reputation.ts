import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { userReputationTable, reputationEventsTable, usersTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";

const router: IRouter = Router();

const POINT_VALUES: Record<string, number> = {
  post_created: 5,
  benchmark_submitted: 20,
  hallucination_reported: 15,
  prompt_uploaded: 10,
  incident_reported: 25,
  paper_explained: 15,
  model_tested: 10,
  discovery_validated: 50,
  discovery_submitted: 50,
  post_reproduced: 5,
};

const TITLE_THRESHOLDS = [
  { min: 5000, title: "Benchmark Master" },
  { min: 2000, title: "Context Warrior" },
  { min: 1000, title: "Reasoning Hunter" },
  { min: 600,  title: "Hallucination Slayer" },
  { min: 300,  title: "Benchmark Hunter" },
  { min: 100,  title: "Prompt Architect" },
  { min: 0,    title: "AI Explorer" },
];

function getTitleForPoints(points: number): string {
  for (const t of TITLE_THRESHOLDS) {
    if (points >= t.min) return t.title;
  }
  return "AI Explorer";
}

router.get("/reputation/:userId", async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }

    const [rep] = await db.select().from(userReputationTable).where(eq(userReputationTable.userId, userId));
    const events = await db.select().from(reputationEventsTable)
      .where(eq(reputationEventsTable.userId, userId))
      .orderBy(desc(reputationEventsTable.createdAt))
      .limit(10);

    const rankResult = await db.execute(
      sql`SELECT COUNT(*)+1 as rank FROM user_reputation WHERE total_points > ${rep?.totalPoints ?? 0}`
    );

    res.json({
      totalPoints: rep?.totalPoints ?? 0,
      level: rep?.level ?? "newcomer",
      title: rep?.title ?? "AI Explorer",
      rank: Number((rankResult.rows[0] as any)?.rank ?? 1),
      recentEvents: events,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get reputation");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/reputation/award", async (req, res) => {
  try {
    const { userId, eventType, referenceId, description } = req.body;
    if (!userId || !eventType) { res.status(400).json({ error: "userId and eventType required" }); return; }

    const points = POINT_VALUES[eventType] ?? 0;

    await db.insert(reputationEventsTable).values({
      userId,
      eventType,
      points,
      referenceId: referenceId ? String(referenceId) : null,
      description: description || null,
    });

    await db.insert(userReputationTable).values({
      userId,
      totalPoints: points,
      title: getTitleForPoints(points),
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: userReputationTable.userId,
      set: {
        totalPoints: sql`user_reputation.total_points + ${points}`,
        title: sql`CASE
          WHEN user_reputation.total_points + ${points} >= 5000 THEN 'Benchmark Master'
          WHEN user_reputation.total_points + ${points} >= 2000 THEN 'Context Warrior'
          WHEN user_reputation.total_points + ${points} >= 1000 THEN 'Reasoning Hunter'
          WHEN user_reputation.total_points + ${points} >= 600  THEN 'Hallucination Slayer'
          WHEN user_reputation.total_points + ${points} >= 300  THEN 'Benchmark Hunter'
          WHEN user_reputation.total_points + ${points} >= 100  THEN 'Prompt Architect'
          ELSE 'AI Explorer'
        END`,
        updatedAt: sql`now()`,
      },
    });

    const [updated] = await db.select().from(userReputationTable).where(eq(userReputationTable.userId, userId));
    res.json({ success: true, points, newState: updated });
  } catch (err) {
    req.log.error({ err }, "Failed to award reputation");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/reputation/leaderboard", async (req, res) => {
  try {
    const rows = await db
      .select({
        userId: userReputationTable.userId,
        totalPoints: userReputationTable.totalPoints,
        title: userReputationTable.title,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
      })
      .from(userReputationTable)
      .leftJoin(usersTable, eq(usersTable.id, userReputationTable.userId))
      .orderBy(desc(userReputationTable.totalPoints))
      .limit(50);

    const leaderboard = rows.map((r, i) => ({ ...r, rank: i + 1 }));
    res.json({ leaderboard });
  } catch (err) {
    req.log.error({ err }, "Failed to get leaderboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
