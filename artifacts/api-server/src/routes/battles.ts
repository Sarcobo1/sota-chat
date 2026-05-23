import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  battlesTable,
  battleVotesTable,
  arenaSessionsTable,
  usersTable,
} from "@workspace/db";
import { eq, desc, sql, and } from "drizzle-orm";
import { callHFInference } from "../lib/external-apis";
import crypto from "crypto";

const router: IRouter = Router();

/**
 * Initialize seed battles on first load
 */
async function initializeSeedBattles() {
  const existing = await db
    .select({ id: battlesTable.id })
    .from(battlesTable)
    .where(eq(battlesTable.isSeeded, true));

  if (existing.length > 0) {
    return; // Already seeded
  }

  const seedBattles = [
    {
      modelAId: "openai/gpt-4",
      modelBId: "meta-llama/Llama-3.1-70B-Instruct",
      category: "llm",
      title: "GPT-4o vs Llama 3.1 70B - Reasoning Showdown",
      description: "Compare the reasoning capabilities of OpenAI's GPT-4o against Meta's Llama 3.1 70B",
      defaultPrompts: [
        "Explain quantum entanglement in simple terms",
        "Write a Python function for binary search",
        "What are the implications of AGI?",
      ],
    },
    {
      modelAId: "meta-llama/Llama-3.1-8B-Instruct",
      modelBId: "mistralai/Mistral-7B-Instruct-v0.3",
      category: "llm",
      title: "Llama 3.1 8B vs Mistral 7B - Speed vs Quality",
      description: "Test speed and quality tradeoffs between Llama 3.1 8B and Mistral 7B",
      defaultPrompts: [
        "Summarize the benefits of machine learning",
        "How do neural networks work?",
        "Write a REST API endpoint",
      ],
    },
    {
      modelAId: "openai/whisper-large-v3",
      modelBId: "meta-llama/Llama-2-7b-chat-hf",
      category: "whisper",
      title: "Whisper Large v3 vs Wav2Vec2 - Speech Recognition",
      description: "Compare speech recognition accuracy between Whisper and Wav2Vec2",
      defaultPrompts: [
        "Transcribe: 'Hello world, this is a test'",
        "Transcribe: 'The quick brown fox'",
        "Transcribe: 'Machine learning is awesome'",
      ],
    },
  ];

  for (const battle of seedBattles) {
    await db.insert(battlesTable).values({
      ...battle,
      votesForA: 0,
      votesForB: 0,
      voteCount: 0,
      isSeeded: true,
    });
  }
}

/**
 * Get all battles
 */
router.get("/battles", async (req, res) => {
  try {
    // Initialize seed battles
    await initializeSeedBattles();

    const { category } = req.query;
    let query: any = db.select().from(battlesTable);

    if (category) {
      query = query.where(eq(battlesTable.category, category as string));
    }

    const battles: (typeof battlesTable.$inferSelect)[] = await query.orderBy(desc(battlesTable.voteCount));

    res.json({ battles });
  } catch (err) {
    req.log.error({ err }, "Failed to get battles");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * Get battle details
 */
router.get("/battles/:id", async (req, res) => {
  try {
    const battleId = Number(req.params.id);

    const [battle] = await db
      .select()
      .from(battlesTable)
      .where(eq(battlesTable.id, battleId))
      .limit(1);

    if (!battle) {
      res.status(404).json({ error: "Battle not found" });
      return;
    }

    // Get votes
    const votes = await db
      .select()
      .from(battleVotesTable)
      .where(eq(battleVotesTable.battleId, battleId));

    res.json({ battle, votes });
  } catch (err) {
    req.log.error({ err }, "Failed to get battle");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * Vote in battle
 */
router.post("/battles/:id/vote", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const battleId = Number(req.params.id);
    const { votedFor, prompt, responseA, responseB, feedback } = req.body;

    if (!["A", "B"].includes(votedFor)) {
      res.status(400).json({ error: "votedFor must be 'A' or 'B'" });
      return;
    }

    // Insert vote
    await db.insert(battleVotesTable).values({
      battleId,
      userId: (req as any).user.id,
      votedFor,
      prompt: prompt || "",
      responseA,
      responseB,
      feedback,
    });

    // Update vote counts
    const voteColumn = votedFor === "A" ? "votes_for_a" : "votes_for_b";
    await db
      .update(battlesTable)
      .set({
        [voteColumn]: sql`${voteColumn} + 1`,
        voteCount: sql`${battlesTable.voteCount} + 1`,
      })
      .where(eq(battlesTable.id, battleId));

    res.json({ voted: true });
  } catch (err) {
    req.log.error({ err }, "Failed to vote in battle");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * Create arena session (blind taste test)
 */
router.post("/arena/session", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { category, prompt } = req.body;

    if (!prompt || typeof prompt !== "string") {
      res.status(400).json({ error: "prompt is required" });
      return;
    }

    if (!category || !["llm", "vision", "code", "video", "image", "reasoning", "whisper"].includes(category)) {
      res.status(400).json({ error: "valid category is required" });
      return;
    }

    // Get random models from HF for the category
    // For now, use predefined model pairs
    const modelPairs: Record<string, [string, string]> = {
      llm: ["meta-llama/Llama-3.1-8B-Instruct", "mistralai/Mistral-7B-Instruct-v0.3"],
      vision: ["google/vit-base-patch16-224", "facebook/deit-base-distilled-patch16-224"],
      code: ["meta-llama/CodeLlama-7b-Instruct-hf", "bigcode/starcoderplus"],
      whisper: ["openai/whisper-large-v3", "openai/whisper-base"],
      image: ["stabilityai/stable-diffusion-xl-base-1.0", "runwayml/stable-diffusion-v1-5"],
      video: ["model1", "model2"],
      reasoning: ["openai/gpt-4", "meta-llama/Llama-3.1-70B-Instruct"],
    };

    const [modelAId, modelBId] = modelPairs[category] || ["model-a", "model-b"];

    // Create session
    const [session] = await db
      .insert(arenaSessionsTable)
      .values({
        userId: (req as any).user.id,
        category,
        modelAId,
        modelBId,
        prompt,
      })
      .returning();

    res.json({
      sessionId: session.id,
      category,
      prompt,
      modelAId,
      modelBId,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create arena session");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * Get arena session responses
 */
router.post("/arena/query", async (req, res) => {
  try {
    const { sessionId, prompt } = req.body;

    if (!sessionId || !prompt) {
      res.status(400).json({ error: "sessionId and prompt are required" });
      return;
    }

    // Get session
    const [session] = await db
      .select()
      .from(arenaSessionsTable)
      .where(eq(arenaSessionsTable.id, Number(sessionId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    // Get HF token from env
    const hfToken = process.env.HF_TOKEN;
    if (!hfToken) {
      res.status(500).json({ error: "HF_TOKEN not configured" });
      return;
    }

    // Call both models in parallel
    try {
      const [responseA, responseB] = await Promise.all([
        callHFInference(session.modelAId, prompt, hfToken).catch(() => ({
          response: "Model temporarily unavailable",
          latency: 0,
        })),
        callHFInference(session.modelBId, prompt, hfToken).catch(() => ({
          response: "Model temporarily unavailable",
          latency: 0,
        })),
      ]);

      // Store responses in session
      await db
        .update(arenaSessionsTable)
        .set({
          responseA: responseA.response,
          responseB: responseB.response,
          metadata: {
            latencyA: responseA.latency,
            latencyB: responseB.latency,
          },
        })
        .where(eq(arenaSessionsTable.id, session.id));

      res.json({
        sessionId: session.id,
        prompt,
        responses: [
          {
            placeholder: "Model A",
            response: responseA.response,
          },
          {
            placeholder: "Model B",
            response: responseB.response,
          },
        ],
      });
    } catch (err) {
      req.log.error({ err }, "Failed to call models");
      res.status(500).json({
        error: "Failed to get model responses",
      });
    }
  } catch (err) {
    req.log.error({ err }, "Failed to query arena");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * Vote in arena session
 */
router.post("/arena/vote", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { sessionId, votedPlaceholder } = req.body;

    if (!sessionId || !votedPlaceholder) {
      res.status(400).json({ error: "sessionId and votedPlaceholder are required" });
      return;
    }

    // Get session
    const [session] = await db
      .select()
      .from(arenaSessionsTable)
      .where(eq(arenaSessionsTable.id, Number(sessionId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    const votedFor = votedPlaceholder === "Model A" ? "A" : "B";
    const actualModel = votedFor === "A" ? session.modelAId : session.modelBId;

    // Update session with vote
    await db
      .update(arenaSessionsTable)
      .set({ userVote: votedFor, votedAt: new Date() })
      .where(eq(arenaSessionsTable.id, session.id));

    // Reveal models
    res.json({
      voted: true,
      reveal: [
        {
          placeholder: "Model A",
          modelName: session.modelAId,
          wasVoted: votedFor === "A",
        },
        {
          placeholder: "Model B",
          modelName: session.modelBId,
          wasVoted: votedFor === "B",
        },
      ],
    });
  } catch (err) {
    req.log.error({ err }, "Failed to vote in arena");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
