import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { modelMemoryEntriesTable, modelProfilesTable, userReputationTable, reputationEventsTable, usersTable } from "@workspace/db";
import { eq, desc, sql, and } from "drizzle-orm";

const router: IRouter = Router();

router.get("/models/:modelId/memory", async (req, res) => {
  try {
    const { modelId } = req.params;
    const entryType = req.query.entryType as string | undefined;
    const limit = Math.min(parseInt(req.query.limit as string || "20"), 50);
    const offset = parseInt(req.query.offset as string || "0");

    const whereClause = entryType
      ? and(eq(modelMemoryEntriesTable.modelId, modelId), eq(modelMemoryEntriesTable.entryType, entryType))
      : eq(modelMemoryEntriesTable.modelId, modelId);

    const entries = await db
      .select({
        id: modelMemoryEntriesTable.id,
        modelId: modelMemoryEntriesTable.modelId,
        userId: modelMemoryEntriesTable.userId,
        entryType: modelMemoryEntriesTable.entryType,
        title: modelMemoryEntriesTable.title,
        description: modelMemoryEntriesTable.description,
        severity: modelMemoryEntriesTable.severity,
        proofData: modelMemoryEntriesTable.proofData,
        upvotes: modelMemoryEntriesTable.upvotes,
        createdAt: modelMemoryEntriesTable.createdAt,
        verifiedAt: modelMemoryEntriesTable.verifiedAt,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
      })
      .from(modelMemoryEntriesTable)
      .leftJoin(usersTable, eq(usersTable.id, modelMemoryEntriesTable.userId))
      .where(whereClause)
      .orderBy(desc(modelMemoryEntriesTable.createdAt))
      .limit(limit)
      .offset(offset);

    res.json({ entries });
  } catch (err) {
    req.log.error({ err }, "Failed to get model memory");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/models/:modelId/memory", async (req, res) => {
  try {
    const { modelId } = req.params;
    const currentUserId = (req as any).currentUserId ?? 1;
    const { entryType, title, description, severity, proofData } = req.body;

    if (!entryType || !title) { res.status(400).json({ error: "entryType and title required" }); return; }

    const [entry] = await db.insert(modelMemoryEntriesTable).values({
      modelId,
      userId: currentUserId,
      entryType,
      title,
      description: description || null,
      severity: severity || "info",
      proofData: proofData || null,
    }).returning();

    await db.insert(modelProfilesTable).values({
      modelId,
      displayName: modelId,
      totalMemoryEntries: 1,
      lastIncidentAt: severity === "critical" ? new Date() : null,
      lastUpdated: new Date(),
    }).onConflictDoUpdate({
      target: modelProfilesTable.modelId,
      set: {
        totalMemoryEntries: sql`model_profiles.total_memory_entries + 1`,
        lastIncidentAt: severity === "critical" ? sql`now()` : sql`model_profiles.last_incident_at`,
        lastUpdated: sql`now()`,
      },
    });

    await db.insert(reputationEventsTable).values({
      userId: currentUserId,
      eventType: "model_tested",
      points: 10,
      referenceId: String(entry.id),
      description: `Submitted ${entryType} for ${modelId}`,
    });

    await db.insert(userReputationTable).values({
      userId: currentUserId,
      totalPoints: 10,
      title: "AI Explorer",
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: userReputationTable.userId,
      set: {
        totalPoints: sql`user_reputation.total_points + 10`,
        updatedAt: sql`now()`,
      },
    });

    res.status(201).json({ entry });
  } catch (err) {
    req.log.error({ err }, "Failed to submit memory entry");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/models/:modelId/profile", async (req, res) => {
  try {
    const { modelId } = req.params;
    const [profile] = await db.select().from(modelProfilesTable)
      .where(eq(modelProfilesTable.modelId, modelId));

    const criticalCount = await db.execute(
      sql`SELECT COUNT(*) as count FROM model_memory_entries WHERE model_id = ${modelId} AND severity = 'critical'`
    );

    res.json({
      profile: profile ?? { modelId, displayName: modelId, totalMemoryEntries: 0, reliabilityScore: 5.0 },
      criticalCount: Number((criticalCount.rows[0] as any)?.count ?? 0),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get model profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/models/trending-incidents", async (req, res) => {
  try {
    const rows = await db
      .select({
        modelId: modelMemoryEntriesTable.modelId,
        count: sql<number>`COUNT(*)`,
        lastAt: sql<string>`MAX(${modelMemoryEntriesTable.createdAt})`,
      })
      .from(modelMemoryEntriesTable)
      .where(eq(modelMemoryEntriesTable.severity, "critical"))
      .groupBy(modelMemoryEntriesTable.modelId)
      .orderBy(desc(sql`MAX(${modelMemoryEntriesTable.createdAt})`))
      .limit(10);

    res.json({ trending: rows });
  } catch (err) {
    req.log.error({ err }, "Failed to get trending incidents");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/models/:modelId/memory/:entryId/upvote", async (req, res) => {
  try {
    const entryId = parseInt(req.params.entryId);
    if (isNaN(entryId)) { res.status(400).json({ error: "Invalid entryId" }); return; }

    const [entry] = await db.update(modelMemoryEntriesTable)
      .set({ upvotes: sql`upvotes + 1` })
      .where(eq(modelMemoryEntriesTable.id, entryId))
      .returning();

    res.json({ upvotes: entry.upvotes });
  } catch (err) {
    req.log.error({ err }, "Failed to upvote");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
