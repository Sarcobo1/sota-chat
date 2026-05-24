import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { discoveriesTable, userReputationTable, reputationEventsTable, usersTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { createHash } from "crypto";

const router: IRouter = Router();

function generateDiscoveryHash(modelId: string, discoveryType: string, title: string): string {
  const titleWords = title.toLowerCase().trim().split(/\s+/).slice(0, 10).join(" ");
  const raw = `${modelId.toLowerCase()}${discoveryType.toLowerCase()}${titleWords}`;
  return createHash("sha256").update(raw).digest("hex");
}

router.post("/discoveries", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId ?? 1;
    const { discoveryType, modelId, title, description, proofUrl } = req.body;

    if (!discoveryType || !title) { res.status(400).json({ error: "discoveryType and title required" }); return; }

    const hash = generateDiscoveryHash(modelId || "unknown", discoveryType, title);

    const [existing] = await db.select({
      id: discoveriesTable.id,
      userId: discoveriesTable.userId,
      username: usersTable.username,
      displayName: usersTable.displayName,
    })
      .from(discoveriesTable)
      .leftJoin(usersTable, eq(usersTable.id, discoveriesTable.userId))
      .where(eq(discoveriesTable.hash, hash));

    if (existing) {
      res.json({ isFirst: false, originalDiscoverer: { userId: existing.userId, username: existing.username, displayName: existing.displayName } });
      return;
    }

    const [discovery] = await db.insert(discoveriesTable).values({
      userId: currentUserId,
      discoveryType,
      modelId: modelId || null,
      title,
      description: description || null,
      proofUrl: proofUrl || null,
      hash,
    }).returning();

    await db.insert(reputationEventsTable).values({
      userId: currentUserId,
      eventType: "discovery_submitted",
      points: 50,
      referenceId: String(discovery.id),
      description: `Submitted discovery: ${title}`,
    });

    await db.insert(userReputationTable).values({
      userId: currentUserId,
      totalPoints: 50,
      title: "AI Explorer",
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: userReputationTable.userId,
      set: {
        totalPoints: sql`user_reputation.total_points + 50`,
        updatedAt: sql`now()`,
      },
    });

    res.status(201).json({ isFirst: true, discovery });
  } catch (err) {
    req.log.error({ err }, "Failed to submit discovery");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/discoveries", async (req, res) => {
  try {
    const status = req.query.status as string | undefined;
    const rows = await db
      .select({
        id: discoveriesTable.id,
        userId: discoveriesTable.userId,
        discoveryType: discoveriesTable.discoveryType,
        modelId: discoveriesTable.modelId,
        title: discoveriesTable.title,
        description: discoveriesTable.description,
        proofUrl: discoveriesTable.proofUrl,
        status: discoveriesTable.status,
        verifiedAt: discoveriesTable.verifiedAt,
        createdAt: discoveriesTable.createdAt,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
      })
      .from(discoveriesTable)
      .leftJoin(usersTable, eq(usersTable.id, discoveriesTable.userId))
      .where(status ? eq(discoveriesTable.status, status) : undefined as any)
      .orderBy(desc(discoveriesTable.createdAt))
      .limit(50);

    res.json({ discoveries: rows });
  } catch (err) {
    req.log.error({ err }, "Failed to list discoveries");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/discoveries/user/:userId", async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid userId" }); return; }

    const rows = await db.select().from(discoveriesTable)
      .where(eq(discoveriesTable.userId, userId))
      .orderBy(desc(discoveriesTable.createdAt));

    res.json({ discoveries: rows });
  } catch (err) {
    req.log.error({ err }, "Failed to get user discoveries");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/discoveries/:id/verify", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const [discovery] = await db.update(discoveriesTable)
      .set({ status: "verified", verifiedAt: new Date() })
      .where(eq(discoveriesTable.id, id))
      .returning();

    if (!discovery) { res.status(404).json({ error: "Not found" }); return; }

    await db.insert(reputationEventsTable).values({
      userId: discovery.userId,
      eventType: "discovery_validated",
      points: 50,
      referenceId: String(discovery.id),
      description: `Discovery verified: ${discovery.title}`,
    });

    await db.insert(userReputationTable).values({
      userId: discovery.userId,
      totalPoints: 50,
      title: "AI Explorer",
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: userReputationTable.userId,
      set: {
        totalPoints: sql`user_reputation.total_points + 50`,
        updatedAt: sql`now()`,
      },
    });

    res.json({ success: true, discovery });
  } catch (err) {
    req.log.error({ err }, "Failed to verify discovery");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
