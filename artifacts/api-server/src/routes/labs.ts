import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { userLabsTable, labExperimentsTable, labSavedPromptsTable, labModelComparisonsTable, usersTable } from "@workspace/db";
import { eq, desc, sql, and } from "drizzle-orm";

const router: IRouter = Router();

router.get("/labs/featured", async (req, res) => {
  try {
    const rows = await db
      .select({
        userId: userLabsTable.userId,
        bio: userLabsTable.bio,
        specializations: userLabsTable.specializations,
        totalExperiments: userLabsTable.totalExperiments,
        lastActiveAt: userLabsTable.lastActiveAt,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
      })
      .from(userLabsTable)
      .leftJoin(usersTable, eq(usersTable.id, userLabsTable.userId))
      .orderBy(desc(userLabsTable.totalExperiments))
      .limit(20);

    res.json({ labs: rows });
  } catch (err) {
    req.log.error({ err }, "Failed to get featured labs");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/labs/:userId", async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }

    const [lab] = await db.select({
      userId: userLabsTable.userId,
      bio: userLabsTable.bio,
      specializations: userLabsTable.specializations,
      publicUrl: userLabsTable.publicUrl,
      totalExperiments: userLabsTable.totalExperiments,
      lastActiveAt: userLabsTable.lastActiveAt,
      username: usersTable.username,
      displayName: usersTable.displayName,
      avatarUrl: usersTable.avatarUrl,
    })
      .from(userLabsTable)
      .leftJoin(usersTable, eq(usersTable.id, userLabsTable.userId))
      .where(eq(userLabsTable.userId, userId));

    const experimentsCount = await db.execute(
      sql`SELECT COUNT(*) as count FROM lab_experiments WHERE user_id = ${userId} AND visibility = 'public'`
    );

    res.json({
      lab: lab ?? { userId, bio: null, specializations: [], totalExperiments: 0 },
      experimentsCount: Number((experimentsCount.rows[0] as any)?.count ?? 0),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get lab");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/labs/:userId", async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }
    const { bio, specializations, publicUrl } = req.body;

    await db.insert(userLabsTable).values({
      userId,
      bio: bio || null,
      specializations: specializations || [],
      publicUrl: publicUrl || null,
      lastActiveAt: new Date(),
    }).onConflictDoUpdate({
      target: userLabsTable.userId,
      set: {
        bio: bio || null,
        specializations: specializations || [],
        publicUrl: publicUrl || null,
        lastActiveAt: sql`now()`,
      },
    });

    const [lab] = await db.select().from(userLabsTable).where(eq(userLabsTable.userId, userId));
    res.json({ lab });
  } catch (err) {
    req.log.error({ err }, "Failed to update lab");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/labs/:userId/experiments", async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }
    const currentUserId = (req as any).currentUserId ?? null;
    const isOwn = currentUserId === userId;

    const experiments = await db.select().from(labExperimentsTable)
      .where(isOwn ? eq(labExperimentsTable.userId, userId) : and(eq(labExperimentsTable.userId, userId), eq(labExperimentsTable.visibility, "public")))
      .orderBy(desc(labExperimentsTable.updatedAt));

    res.json({ experiments });
  } catch (err) {
    req.log.error({ err }, "Failed to get experiments");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/labs/:userId/experiments", async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }
    const { title, description, experimentType, modelIds, status, visibility, resultSummary, proofData } = req.body;

    if (!title || !experimentType) { res.status(400).json({ error: "title and experimentType required" }); return; }

    const [experiment] = await db.insert(labExperimentsTable).values({
      userId,
      title,
      description: description || null,
      experimentType,
      modelIds: modelIds || [],
      status: status || "draft",
      visibility: visibility || "public",
      resultSummary: resultSummary || null,
      proofData: proofData || null,
    }).returning();

    await db.insert(userLabsTable).values({
      userId,
      totalExperiments: 1,
      lastActiveAt: new Date(),
    }).onConflictDoUpdate({
      target: userLabsTable.userId,
      set: {
        totalExperiments: sql`user_labs.total_experiments + 1`,
        lastActiveAt: sql`now()`,
      },
    });

    res.status(201).json({ experiment });
  } catch (err) {
    req.log.error({ err }, "Failed to create experiment");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/labs/:userId/experiments/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
    const { title, description, status, resultSummary, visibility } = req.body;

    const [experiment] = await db.update(labExperimentsTable)
      .set({
        ...(title ? { title } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(status ? { status } : {}),
        ...(resultSummary !== undefined ? { resultSummary } : {}),
        ...(visibility ? { visibility } : {}),
        updatedAt: new Date(),
      })
      .where(eq(labExperimentsTable.id, id))
      .returning();

    if (!experiment) { res.status(404).json({ error: "Not found" }); return; }
    res.json({ experiment });
  } catch (err) {
    req.log.error({ err }, "Failed to update experiment");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/labs/:userId/prompts", async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }

    const prompts = await db.select().from(labSavedPromptsTable)
      .where(eq(labSavedPromptsTable.userId, userId))
      .orderBy(desc(labSavedPromptsTable.createdAt));

    res.json({ prompts });
  } catch (err) {
    req.log.error({ err }, "Failed to get prompts");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/labs/:userId/prompts", async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }
    const { title, prompt, modelId, tags, useCase, successRate, notes } = req.body;

    if (!title || !prompt) { res.status(400).json({ error: "title and prompt required" }); return; }

    const [saved] = await db.insert(labSavedPromptsTable).values({
      userId,
      title,
      prompt,
      modelId: modelId || null,
      tags: tags || [],
      useCase: useCase || null,
      successRate: successRate ?? null,
      notes: notes || null,
    }).returning();

    res.status(201).json({ prompt: saved });
  } catch (err) {
    req.log.error({ err }, "Failed to save prompt");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/labs/:userId/comparisons", async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }

    const comparisons = await db.select().from(labModelComparisonsTable)
      .where(eq(labModelComparisonsTable.userId, userId))
      .orderBy(desc(labModelComparisonsTable.createdAt));

    res.json({ comparisons });
  } catch (err) {
    req.log.error({ err }, "Failed to get comparisons");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/labs/:userId/comparisons", async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }
    const { title, modelIds, criteria, results, conclusion } = req.body;

    if (!title) { res.status(400).json({ error: "title required" }); return; }

    const [comparison] = await db.insert(labModelComparisonsTable).values({
      userId,
      title,
      modelIds: modelIds || [],
      criteria: criteria || [],
      results: results || null,
      conclusion: conclusion || null,
    }).returning();

    res.status(201).json({ comparison });
  } catch (err) {
    req.log.error({ err }, "Failed to create comparison");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
