import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { roomsTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/rooms", async (req, res) => {
  try {
    const rooms = await db
      .select({
        id: roomsTable.id,
        title: roomsTable.title,
        description: roomsTable.description,
        status: roomsTable.status,
        isPublic: roomsTable.isPublic,
        participantCount: roomsTable.participantCount,
        maxParticipants: roomsTable.maxParticipants,
        tags: roomsTable.tags,
        createdAt: roomsTable.createdAt,
        host: {
          id: usersTable.id,
          username: usersTable.username,
          displayName: usersTable.displayName,
          avatarUrl: usersTable.avatarUrl,
        },
      })
      .from(roomsTable)
      .innerJoin(usersTable, eq(roomsTable.hostId, usersTable.id))
      .where(eq(roomsTable.status, "live"))
      .orderBy(desc(roomsTable.participantCount))
      .limit(20);

    res.json({ rooms, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get rooms");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/rooms", async (req, res) => {
  try {
    const { title, description, hostId, isPublic, maxParticipants, tags } = req.body;

    const [room] = await db
      .insert(roomsTable)
      .values({ title, description, hostId, isPublic: isPublic ?? true, maxParticipants: maxParticipants || 100, tags })
      .returning();

    res.status(201).json(room);
  } catch (err) {
    req.log.error({ err }, "Failed to create room");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/rooms/:id", async (req, res) => {
  try {
    const [room] = await db
      .select()
      .from(roomsTable)
      .where(eq(roomsTable.id, Number(req.params.id)))
      .limit(1);

    if (!room) {
      res.status(404).json({ error: "Room not found" });
      return;
    }

    res.json(room);
  } catch (err) {
    req.log.error({ err }, "Failed to get room");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
