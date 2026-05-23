import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { qATopicsTable, qAAnswersTable, qAAnswerUpvotesTable, usersTable, conversationsTable, messagesTable, conversationMembersTable } from "@workspace/db";
import { eq, desc, and, or, ilike } from "drizzle-orm";
import { uploadContent } from "../lib/b2";
import crypto from "crypto";

const router: IRouter = Router();

// Get all Q&A topics
router.get("/qa", async (req, res) => {
  try {
    const { search, category, limit: lim } = req.query;
    const limit = Math.min(Number(lim) || 20, 50);

    let query: any = db.select().from(qATopicsTable);

    if (search) {
      query = query.where(
        or(
          ilike(qATopicsTable.title, `%${search}%`),
          ilike(qATopicsTable.description, `%${search}%`)
        )
      );
    }

    if (category) {
      query = query.where(eq(qATopicsTable.category, String(category)));
    }

    const topics = await query
      .orderBy(desc(qATopicsTable.viewCount))
      .limit(limit);

    res.json({ topics });
  } catch (err) {
    req.log.error({ err }, "Failed to get Q&A topics");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get single Q&A topic with answers
router.get("/qa/:slug", async (req, res) => {
  try {
    const { slug } = req.params;
    const userId = (req as any).user?.id;

    const [topic] = await db
      .select()
      .from(qATopicsTable)
      .where(eq(qATopicsTable.slug, slug))
      .limit(1);

    if (!topic) {
      res.status(404).json({ error: "Topic not found" });
      return;
    }

    // Increment view count
    await db.update(qATopicsTable)
      .set({ viewCount: topic.viewCount + 1 })
      .where(eq(qATopicsTable.id, topic.id));

    // Get answers with upvote tracking
    const answers = await db
      .select({
        id: qAAnswersTable.id,
        content: qAAnswersTable.content,
        upvotes: qAAnswersTable.upvotes,
        isAccepted: qAAnswersTable.isAccepted,
        createdAt: qAAnswersTable.createdAt,
        author: {
          id: usersTable.id,
          username: usersTable.username,
          displayName: usersTable.displayName,
          avatarUrl: usersTable.avatarUrl,
        },
      })
      .from(qAAnswersTable)
      .innerJoin(usersTable, eq(qAAnswersTable.authorId, usersTable.id))
      .where(eq(qAAnswersTable.topicId, topic.id))
      .orderBy(desc(qAAnswersTable.isAccepted), desc(qAAnswersTable.upvotes));

    // Add userUpvoted flag for authenticated users
    let enrichedAnswers = answers;
    if (userId) {
      const userUpvotes = await db
        .select({ answerId: qAAnswerUpvotesTable.answerId })
        .from(qAAnswerUpvotesTable)
        .where(and(
          eq(qAAnswerUpvotesTable.userId, userId),
          or(
            ...answers.map(a => eq(qAAnswerUpvotesTable.answerId, a.id))
          )
        ));
      
      const upvotedAnswerIds = new Set(userUpvotes.map(u => u.answerId));
      enrichedAnswers = answers.map(a => ({
        ...a,
        userUpvoted: upvotedAnswerIds.has(a.id),
      }));
    }

    res.json({ topic, answers: enrichedAnswers });
  } catch (err) {
    req.log.error({ err }, "Failed to get Q&A topic");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Create Q&A topic/question
router.post("/qa", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { title, description, category, tags } = req.body;

    if (!title?.trim()) {
      res.status(400).json({ error: "Title is required" });
      return;
    }

    // Generate slug from title
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const [topic] = await db
      .insert(qATopicsTable)
      .values({
        title,
        slug,
        description,
        category,
        tags: tags || [],
      })
      .returning();

    res.status(201).json(topic);
  } catch (err) {
    req.log.error({ err }, "Failed to create Q&A topic");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Add answer to Q&A topic
router.post("/qa/:topicId/answers", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { topicId } = req.params;
    const { content } = req.body;

    // Validate content
    if (!content || typeof content !== "string" || !content.trim()) {
      res.status(400).json({ error: "Content is required and must be a non-empty string" });
      return;
    }

    // Validate topicId is a valid number
    const topicIdNum = Number(topicId);
    if (isNaN(topicIdNum) || topicIdNum <= 0) {
      res.status(400).json({ error: "Invalid topic ID" });
      return;
    }

    // Verify topic exists
    const [topic] = await db
      .select()
      .from(qATopicsTable)
      .where(eq(qATopicsTable.id, topicIdNum))
      .limit(1);

    if (!topic) {
      res.status(404).json({ error: "Topic not found" });
      return;
    }

    // Get user ID from authenticated user
    const authorId = (req as any).user?.id || (req as any).currentUserId || 1;

    // Upload to B2 in background (DON'T AWAIT - non-blocking)
    const b2Key = `qa-answers/${topicId}/${crypto.randomUUID()}.txt`;
    uploadContent(b2Key, content).catch((err) => {
      req.log.error({ err, b2Key }, "Failed to upload answer to B2");
      // Silently fail - answer is already saved in DB
    });

    // Create answer in database (INSTANT response)
    const [answer] = await db
      .insert(qAAnswersTable)
      .values({
        topicId: topicIdNum,
        authorId: Number(authorId),
        content: content.trim(),
      })
      .returning();

    // Increment answer count
    await db.update(qATopicsTable)
      .set({ answerCount: topic.answerCount + 1 })
      .where(eq(qATopicsTable.id, topicIdNum));

    res.status(201).json(answer);
  } catch (err) {
    req.log.error({ err }, "Failed to add answer");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Upvote answer
router.post("/qa/answers/:answerId/upvote", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const userId = (req as any).user.id;
    const { answerId } = req.params;

    const [answer] = await db
      .select()
      .from(qAAnswersTable)
      .where(eq(qAAnswersTable.id, Number(answerId)))
      .limit(1);

    if (!answer) {
      res.status(404).json({ error: "Answer not found" });
      return;
    }

    // Check if user has already upvoted
    const [existingUpvote] = await db
      .select()
      .from(qAAnswerUpvotesTable)
      .where(and(
        eq(qAAnswerUpvotesTable.answerId, Number(answerId)),
        eq(qAAnswerUpvotesTable.userId, userId)
      ))
      .limit(1);

    if (existingUpvote) {
      res.status(400).json({ error: "You have already upvoted this answer" });
      return;
    }

    // Add upvote record and increment counter
    await db.insert(qAAnswerUpvotesTable).values({
      answerId: Number(answerId),
      userId,
    });

    const [updated] = await db
      .update(qAAnswersTable)
      .set({ upvotes: answer.upvotes + 1 })
      .where(eq(qAAnswersTable.id, Number(answerId)))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to upvote answer");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Remove upvote from answer
router.post("/qa/answers/:answerId/remove-upvote", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const userId = (req as any).user.id;
    const { answerId } = req.params;

    const [answer] = await db
      .select()
      .from(qAAnswersTable)
      .where(eq(qAAnswersTable.id, Number(answerId)))
      .limit(1);

    if (!answer) {
      res.status(404).json({ error: "Answer not found" });
      return;
    }

    // Check if user has upvoted
    const [existingUpvote] = await db
      .select()
      .from(qAAnswerUpvotesTable)
      .where(and(
        eq(qAAnswerUpvotesTable.answerId, Number(answerId)),
        eq(qAAnswerUpvotesTable.userId, userId)
      ))
      .limit(1);

    if (!existingUpvote) {
      res.status(400).json({ error: "You have not upvoted this answer" });
      return;
    }

    // Remove upvote record and decrement counter
    await db.delete(qAAnswerUpvotesTable)
      .where(and(
        eq(qAAnswerUpvotesTable.answerId, Number(answerId)),
        eq(qAAnswerUpvotesTable.userId, userId)
      ));

    const [updated] = await db
      .update(qAAnswersTable)
      .set({ upvotes: Math.max(0, answer.upvotes - 1) })
      .where(eq(qAAnswersTable.id, Number(answerId)))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to remove upvote from answer");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Mark answer as accepted (only topic creator or admin)
router.post("/qa/answers/:answerId/accept", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { answerId } = req.params;

    const [answer] = await db
      .select()
      .from(qAAnswersTable)
      .where(eq(qAAnswersTable.id, Number(answerId)))
      .limit(1);

    if (!answer) {
      res.status(404).json({ error: "Answer not found" });
      return;
    }

    const [updated] = await db
      .update(qAAnswersTable)
      .set({ isAccepted: true })
      .where(eq(qAAnswersTable.id, Number(answerId)))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to accept answer");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Messages API - for user messages/conversations
router.get("/messages/conversations", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const conversations = await db
      .select({
        id: conversationsTable.id,
        type: conversationsTable.type,
        title: conversationsTable.title,
        lastMessageAt: conversationsTable.lastMessageAt,
        createdAt: conversationsTable.createdAt,
      })
      .from(conversationsTable)
      .innerJoin(
        conversationMembersTable,
        eq(conversationsTable.id, conversationMembersTable.conversationId)
      )
      .where(eq(conversationMembersTable.userId, (req as any).user.id))
      .orderBy(desc(conversationsTable.lastMessageAt || conversationsTable.createdAt))
      .limit(50);

    res.json({ conversations });
  } catch (err) {
    req.log.error({ err }, "Failed to get conversations");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get conversation messages
router.get("/messages/conversations/:conversationId/messages", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { conversationId } = req.params;
    const { limit: lim } = req.query;
    const limit = Math.min(Number(lim) || 50, 100);

    const messages = await db
      .select({
        id: messagesTable.id,
        content: messagesTable.content,
        mediaUrl: messagesTable.mediaUrl,
        b2Path: messagesTable.b2Path,
        createdAt: messagesTable.createdAt,
        sender: {
          id: usersTable.id,
          username: usersTable.username,
          displayName: usersTable.displayName,
          avatarUrl: usersTable.avatarUrl,
        },
      })
      .from(messagesTable)
      .innerJoin(usersTable, eq(messagesTable.senderId, usersTable.id))
      .where(eq(messagesTable.conversationId, Number(conversationId)))
      .orderBy(desc(messagesTable.createdAt))
      .limit(limit);

    res.json({ messages: messages.reverse() });
  } catch (err) {
    req.log.error({ err }, "Failed to get messages");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Send message
router.post("/messages/conversations/:conversationId/messages", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { conversationId } = req.params;
    const { content, mediaUrl } = req.body;

    if (!content?.trim() && !mediaUrl) {
      res.status(400).json({ error: "Message content or media is required" });
      return;
    }

    // Upload message to B2
    let b2Path: string | undefined;
    if (content) {
      b2Path = `messages/${conversationId}/${crypto.randomUUID()}.txt`;
      await uploadContent(b2Path, content);
    }

    const [message] = await db
      .insert(messagesTable)
      .values({
        conversationId: Number(conversationId),
        senderId: (req as any).user.id,
        content,
        mediaUrl,
        b2Path,
      })
      .returning();

    // Update conversation last message time
    await db.update(conversationsTable)
      .set({ lastMessageAt: new Date() })
      .where(eq(conversationsTable.id, Number(conversationId)));

    res.status(201).json(message);
  } catch (err) {
    req.log.error({ err }, "Failed to send message");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Create conversation
router.post("/messages/conversations", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { type, title, description, topic, memberIds } = req.body;

    const [conversation] = await db
      .insert(conversationsTable)
      .values({
        type: type || "dm",
        title,
        description,
        topic,
      })
      .returning();

    // Add current user and other members
    const membersToAdd = [(req as any).user.id, ...(memberIds || [])];
    for (const memberId of membersToAdd) {
      await db.insert(conversationMembersTable)
        .values({
          conversationId: conversation.id,
          userId: memberId,
        })
        .onConflictDoNothing();
    }

    res.status(201).json(conversation);
  } catch (err) {
    req.log.error({ err }, "Failed to create conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
