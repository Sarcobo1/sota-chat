import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { modelsTable, usersTable, modelBenchmarksTable, modelLikesTable, modelCommentsTable, modelTestResultsTable, modelReputationTable } from "@workspace/db";
import { eq, desc, like, or, and, sql } from "drizzle-orm";
import { uploadContent } from "../lib/b2";
import crypto from "crypto";

const router: IRouter = Router();

// Get models with sorting and filtering
router.get("/models", async (req, res) => {
  try {
    const category = (req.query.category as string) || "llm";
    const limit = Math.min(Number(req.query.limit) || 10, 50);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    // Get current user's HF API key if available
    let userHfApiKey: string | null = null;
    const currentUserId = (req as any).currentUserId;
    if (currentUserId) {
      const [user] = await db
        .select({ huggingfaceApiKey: usersTable.huggingfaceApiKey })
        .from(usersTable)
        .where(eq(usersTable.id, currentUserId))
        .limit(1);
      userHfApiKey = user?.huggingfaceApiKey || null;
    }

    let hfUrl = "https://huggingface.co/api/models?sort=likes&direction=-1&limit=100";
    if (category === "vision") {
      hfUrl += "&filter=image-to-text";
    } else if (category === "code") {
      hfUrl += "&filter=text-generation&search=code";
    } else if (category === "video") {
      hfUrl += "&filter=text-to-video";
    } else if (category === "image") {
      hfUrl += "&filter=text-to-image";
    } else if (category === "reasoning") {
      hfUrl += "&filter=text-generation&search=reasoning";
    } else if (category === "whisper") {
      hfUrl += "&filter=automatic-speech-recognition&search=whisper";
    } else {
      hfUrl += "&filter=text-generation";
    }

    // Add timeout to Hugging Face requests for faster response
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000); // 8 second timeout
    
    const hfHeaders: any = { signal: controller.signal };
    if (userHfApiKey) {
      hfHeaders.headers = { Authorization: `Bearer ${userHfApiKey}` };
    }
    
    const hfRes = await fetch(hfUrl, hfHeaders);
    clearTimeout(timeout);
    
    if (!hfRes.ok) {
      throw new Error(`HF Hub API returned status ${hfRes.status}`);
    }
    const hfModels = (await hfRes.json()) as any[];

    const models = [];
    const slicedHfModels = hfModels.slice(offset, offset + limit);

    for (const m of slicedHfModels) {
      let [dbModel] = await db
        .select()
        .from(modelsTable)
        .where(eq(modelsTable.huggingfaceId, m.id))
        .limit(1);

      if (!dbModel) {
        const idLower = m.id.toLowerCase();
        let paramCount = "8B";
        if (idLower.includes("7b")) paramCount = "7B";
        else if (idLower.includes("70b")) paramCount = "70B";
        else if (idLower.includes("1.5b")) paramCount = "1.5B";
        else if (idLower.includes("3b")) paramCount = "3B";
        else if (idLower.includes("8b")) paramCount = "8B";
        else if (idLower.includes("9b")) paramCount = "9B";
        else if (idLower.includes("2b")) paramCount = "2B";

        let arch = "Transformer";
        if (m.tags?.includes("llama")) arch = "Llama";
        else if (m.tags?.includes("mistral")) arch = "Mistral";
        else if (m.tags?.includes("qwen")) arch = "Qwen";
        else if (m.tags?.includes("gemma")) arch = "Gemma";

        const slug = m.id.replace("/", "-").toLowerCase() + "-" + Math.floor(Math.random() * 1000);
        const [inserted] = await db
          .insert(modelsTable)
          .values({
            ownerId: 1,
            name: m.id.split("/")[1] || m.id,
            slug,
            description: `Leading ${category} intelligence model from Hugging Face Hub. Trained by ${m.author || "open-source community"}, achieving high efficiency.`,
            architecture: arch,
            parameterCount: paramCount,
            modelType: category,
            license: "Apache-2.0",
            huggingfaceId: m.id,
            likesCount: 0,  // Start with 0 likes on our platform (not HF likes)
            downloadsCount: 0,  // Start with 0 downloads on our platform (not HF downloads)
            commentsCount: 0,
            tags: (m.tags || []).slice(0, 4)
          })
          .returning();
        dbModel = inserted;
      }

      let isLiked = false;
      const currentUserId = (req as any).currentUserId;
      if (currentUserId) {
        const [likeRecord] = await db
          .select()
          .from(modelLikesTable)
          .where(and(eq(modelLikesTable.modelId, dbModel.id), eq(modelLikesTable.userId, currentUserId)))
          .limit(1);
        isLiked = !!likeRecord;
      }

      models.push({
        id: dbModel.id,
        name: dbModel.name,
        slug: dbModel.slug,
        description: dbModel.description,
        architecture: dbModel.architecture,
        parameterCount: dbModel.parameterCount,
        modelType: dbModel.modelType,
        license: dbModel.license,
        likesCount: dbModel.likesCount,
        downloadsCount: dbModel.downloadsCount,
        commentsCount: dbModel.commentsCount,
        tags: dbModel.tags,
        isFineTuned: dbModel.isFineTuned,
        createdAt: dbModel.createdAt.toISOString(),
        huggingfaceId: dbModel.huggingfaceId,
        isLiked,
        owner: {
          id: 1,
          username: "sota_system",
          displayName: "SOTA AI",
          avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=sota_system",
        }
      });
    }

    res.json({ models, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get live Hugging Face models");
    
    const fallbackModels = [
      {
        id: 1,
        name: "Llama-3-8B-Instruct",
        slug: "meta-llama-llama-3-8b-instruct",
        description: "Meta's flagship 8B parameter instruction-tuned model, optimized for dialogue and agentic tasks.",
        architecture: "Llama",
        parameterCount: "8B",
        modelType: "llm",
        license: "Llama-3",
        likesCount: 14500,
        downloadsCount: 189000,
        commentsCount: 24,
        tags: ["text-generation", "meta", "instruct"],
        isFineTuned: true,
        huggingfaceId: "meta-llama/Meta-Llama-3-8B-Instruct",
        owner: {
          id: 1,
          username: "sota_system",
          displayName: "SOTA AI",
          avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=sota_system",
        }
      },
      {
        id: 2,
        name: "DeepSeek-R1-Distill-Qwen-1.5B",
        slug: "deepseek-ai-deepseek-r1-distill-qwen-1-5b",
        description: "Distilled reasoning model based on Qwen-1.5B, optimized for step-by-step thinking and logic.",
        architecture: "Qwen",
        parameterCount: "1.5B",
        modelType: "llm",
        license: "MIT",
        likesCount: 9800,
        downloadsCount: 120000,
        commentsCount: 18,
        tags: ["reasoning", "distilled", "math"],
        isFineTuned: true,
        huggingfaceId: "deepseek-ai/DeepSeek-R1-Distill-Qwen-1.5B",
        owner: {
          id: 1,
          username: "sota_system",
          displayName: "SOTA AI",
          avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=sota_system",
        }
      }
    ];
    res.json({ models: fallbackModels, nextCursor: null });
  }
});

// Create model
router.post("/models", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { name, slug, description, architecture, parameterCount, modelType, license, apiUrl, apiKey, isFineTuned } = req.body;

    const [model] = await db
      .insert(modelsTable)
      .values({ 
        name, 
        slug, 
        description, 
        architecture, 
        parameterCount, 
        modelType: modelType || "llm", 
        license, 
        apiUrl,
        apiKey,
        isFineTuned: isFineTuned || false,
        ownerId: (req as any).user.id
      })
      .returning();

    res.status(201).json(model);
  } catch (err) {
    req.log.error({ err }, "Failed to create model");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get model details
router.get("/models/:id", async (req, res) => {
  try {
    const modelId = Number(req.params.id);
    const currentUserId = (req as any).user?.id;

    const [model] = await db
      .select({
        id: modelsTable.id,
        name: modelsTable.name,
        slug: modelsTable.slug,
        description: modelsTable.description,
        architecture: modelsTable.architecture,
        parameterCount: modelsTable.parameterCount,
        modelType: modelsTable.modelType,
        license: modelsTable.license,
        apiUrl: modelsTable.apiUrl,
        likesCount: modelsTable.likesCount,
        commentsCount: modelsTable.commentsCount,
        tags: modelsTable.tags,
        isFineTuned: modelsTable.isFineTuned,
        createdAt: modelsTable.createdAt,
        owner: {
          id: usersTable.id,
          username: usersTable.username,
          displayName: usersTable.displayName,
          avatarUrl: usersTable.avatarUrl,
        },
      })
      .from(modelsTable)
      .innerJoin(usersTable, eq(modelsTable.ownerId, usersTable.id))
      .where(eq(modelsTable.id, modelId))
      .limit(1);

    if (!model) {
      res.status(404).json({ error: "Model not found" });
      return;
    }

    // Get test results
    const testResults = await db
      .select()
      .from(modelTestResultsTable)
      .where(eq(modelTestResultsTable.modelId, modelId));

    // Check if liked by current user
    let isLiked = false;
    if (currentUserId) {
      const [like] = await db
        .select()
        .from(modelLikesTable)
        .where(and(eq(modelLikesTable.modelId, modelId), eq(modelLikesTable.userId, currentUserId)))
        .limit(1);
      isLiked = !!like;
    }

    res.json({ ...model, testResults, isLiked });
  } catch (err) {
    req.log.error({ err }, "Failed to get model");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Like model
router.post("/models/:id/like", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const modelId = Number(req.params.id);
    const currentUserId = (req as any).user.id;

    // Check if already liked
    const [existing] = await db
      .select()
      .from(modelLikesTable)
      .where(and(eq(modelLikesTable.modelId, modelId), eq(modelLikesTable.userId, currentUserId)))
      .limit(1);

    if (existing) {
      res.status(400).json({ error: "Already liked" });
      return;
    }

    await db.insert(modelLikesTable).values({ modelId, userId: currentUserId });
    await db.update(modelsTable)
      .set({ likesCount: sql`${modelsTable.likesCount} + 1` })
      .where(eq(modelsTable.id, modelId));

    res.json({ liked: true });
  } catch (err) {
    req.log.error({ err }, "Failed to like model");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Unlike model
router.delete("/models/:id/like", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const modelId = Number(req.params.id);
    const currentUserId = (req as any).user.id;

    await db.delete(modelLikesTable)
      .where(and(eq(modelLikesTable.modelId, modelId), eq(modelLikesTable.userId, currentUserId)));

    await db.update(modelsTable)
      .set({ likesCount: sql`${modelsTable.likesCount} - 1` })
      .where(eq(modelsTable.id, modelId));

    res.json({ liked: false });
  } catch (err) {
    req.log.error({ err }, "Failed to unlike model");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get model comments
router.get("/models/:id/comments", async (req, res) => {
  try {
    const modelId = Number(req.params.id);

    // Check if model exists
    const [model] = await db
      .select({ id: modelsTable.id })
      .from(modelsTable)
      .where(eq(modelsTable.id, modelId))
      .limit(1);

    if (!model) {
      res.status(404).json({ error: "Model not found", comments: [] });
      return;
    }

    const comments = await db
      .select({
        id: modelCommentsTable.id,
        content: modelCommentsTable.content,
        b2Url: modelCommentsTable.b2Url,
        likesCount: modelCommentsTable.likesCount,
        createdAt: modelCommentsTable.createdAt,
        authorId: modelCommentsTable.authorId,
        author: {
          id: usersTable.id,
          username: usersTable.username,
          displayName: usersTable.displayName,
          avatarUrl: usersTable.avatarUrl,
        },
      })
      .from(modelCommentsTable)
      .leftJoin(usersTable, eq(modelCommentsTable.authorId, usersTable.id))
      .where(eq(modelCommentsTable.modelId, modelId))
      .orderBy(desc(modelCommentsTable.createdAt))
      .limit(50);

    // Filter out comments with null authors (deleted users)
    const validComments = comments.filter(c => c.author && c.author.id);
    
    res.json({ comments: validComments });
  } catch (err) {
    req.log.error({ err }, "Failed to get model comments");
    res.status(500).json({ error: "Internal server error", comments: [] });
  }
});

// Add model comment
router.post("/models/:id/comments", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const modelId = Number(req.params.id);
    const { content } = req.body;
    const authorId = (req as any).user.id;

    // Validate input
    if (!content || content.trim().length === 0) {
      res.status(400).json({ error: "Comment content is required" });
      return;
    }

    // Check if model exists
    const [model] = await db
      .select({ id: modelsTable.id })
      .from(modelsTable)
      .where(eq(modelsTable.id, modelId))
      .limit(1);

    if (!model) {
      res.status(404).json({ error: "Model not found" });
      return;
    }

    // Ensure author user exists
    const [user] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, authorId))
      .limit(1);

    if (!user) {
      // Create user if doesn't exist
      await db.insert(usersTable).values({
        id: authorId,
        username: (req as any).user.username || `user_${authorId}`,
        displayName: (req as any).user.displayName || `User ${authorId}`
      }).onConflictDoNothing();
    }

    let b2Url: string | null = null;
    try {
      const b2Key = `comments/model-${modelId}/user-${authorId}-${crypto.randomUUID()}.json`;
      const payload = JSON.stringify({
        modelId,
        authorId,
        content,
        createdAt: new Date().toISOString()
      }, null, 2);
      b2Url = await uploadContent(b2Key, payload, "application/json");
    } catch (err) {
      req.log.error({ err }, "Failed to upload model comment to B2");
    }

    const [comment] = await db
      .insert(modelCommentsTable)
      .values({
        modelId,
        content,
        authorId,
        b2Url,
      })
      .returning();

    // Increment comment count on model
    await db.update(modelsTable)
      .set({ commentsCount: sql`${modelsTable.commentsCount} + 1` })
      .where(eq(modelsTable.id, modelId));

    res.status(201).json(comment);
  } catch (err) {
    req.log.error({ err }, "Failed to add comment");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Add test result
router.post("/models/:id/test-results", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const modelId = Number(req.params.id);
    const { testName, metrics, inputExample, outputExample, beforeMetrics, afterMetrics } = req.body;

    // Calculate improvement percent if both metrics available
    let improvementPercent = null;
    if (beforeMetrics && afterMetrics) {
      const beforeScore = beforeMetrics.accuracy || 0;
      const afterScore = afterMetrics.accuracy || 0;
      improvementPercent = ((afterScore - beforeScore) / beforeScore * 100);
    }

    const [result] = await db
      .insert(modelTestResultsTable)
      .values({
        modelId,
        testName,
        metrics,
        inputExample,
        outputExample,
        beforeMetrics,
        afterMetrics,
        improvementPercent,
      })
      .returning();

    res.status(201).json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to add test result");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get model reputation leaderboard
router.get("/models/reputation", async (req, res) => {
  try {
    const { limit: lim } = req.query;
    const limit = Math.min(Number(lim) || 20, 50);

    const reputations = await db
      .select({
        id: modelReputationTable.id,
        modelName: modelReputationTable.modelName,
        reputationScore: modelReputationTable.reputationScore,
        testCount: modelReputationTable.testCount,
        developer: {
          id: usersTable.id,
          username: usersTable.username,
          displayName: usersTable.displayName,
          avatarUrl: usersTable.avatarUrl,
        },
      })
      .from(modelReputationTable)
      .innerJoin(usersTable, eq(modelReputationTable.developerId, usersTable.id))
      .orderBy(desc(modelReputationTable.reputationScore), desc(modelReputationTable.testCount))
      .limit(limit);

    res.json({ reputations, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get model reputation leaderboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Vote on a model's reputation
router.post("/models/:id/vote", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const modelId = Number(req.params.id);
    const currentUserId = (req as any).user.id;

    const [model] = await db
      .select({ id: modelsTable.id, name: modelsTable.name, ownerId: modelsTable.ownerId })
      .from(modelsTable)
      .where(eq(modelsTable.id, modelId))
      .limit(1);

    if (!model) {
      res.status(404).json({ error: "Model not found" });
      return;
    }

    const [existing] = await db
      .select()
      .from(modelReputationTable)
      .where(and(eq(modelReputationTable.modelName, model.name), eq(modelReputationTable.developerId, model.ownerId)))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(modelReputationTable)
        .set({ reputationScore: sql`${modelReputationTable.reputationScore} + 1` })
        .where(eq(modelReputationTable.id, existing.id))
        .returning();

      res.json(updated);
      return;
    }

    const [created] = await db
      .insert(modelReputationTable)
      .values({
        modelName: model.name,
        developerId: model.ownerId,
        reputationScore: 1,
        testCount: 0,
      })
      .returning();

    res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "Failed to vote on model reputation");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get benchmarks/battles
router.get("/benchmarks", async (req, res) => {
  try {
    const benchmarks = await db
      .select({
        id: modelBenchmarksTable.id,
        taskDescription: modelBenchmarksTable.taskDescription,
        status: modelBenchmarksTable.status,
        winnerId: modelBenchmarksTable.winnerId,
        challengerScore: modelBenchmarksTable.challengerScore,
        defenderScore: modelBenchmarksTable.defenderScore,
        testCaseResults: modelBenchmarksTable.testCaseResults,
        challenger: {
          id: modelsTable.id,
          name: modelsTable.name,
        },
        createdAt: modelBenchmarksTable.createdAt,
        completedAt: modelBenchmarksTable.completedAt,
      })
      .from(modelBenchmarksTable)
      .innerJoin(modelsTable, eq(modelBenchmarksTable.challengerModelId, modelsTable.id))
      .orderBy(desc(modelBenchmarksTable.createdAt))
      .limit(20);

    res.json({ benchmarks, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get benchmarks");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Create benchmark/battle
router.post("/benchmarks", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { challengerModelId, defenderModelId, taskDescription, testCases } = req.body;

    // Fetch both models
    const [challenger] = await db.select().from(modelsTable).where(eq(modelsTable.id, challengerModelId)).limit(1);
    const [defender] = await db.select().from(modelsTable).where(eq(modelsTable.id, defenderModelId)).limit(1);

    if (!challenger || !defender) {
      res.status(404).json({ error: "One or both models not found" });
      return;
    }

    // Create benchmark
    const [benchmark] = await db
      .insert(modelBenchmarksTable)
      .values({ 
        challengerModelId, 
        defenderModelId, 
        taskDescription,
        status: "pending",
      })
      .returning();

    res.status(201).json(benchmark);
  } catch (err) {
    req.log.error({ err }, "Failed to create benchmark");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Run benchmark (execute test cases)
router.post("/benchmarks/:id/run", async (req, res) => {
  try {
    if (!(req as any).user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const benchmarkId = Number(req.params.id);
    const { testCases } = req.body;

    const [benchmark] = await db
      .select()
      .from(modelBenchmarksTable)
      .where(eq(modelBenchmarksTable.id, benchmarkId))
      .limit(1);

    if (!benchmark) {
      res.status(404).json({ error: "Benchmark not found" });
      return;
    }

    // Get models
    const [challenger] = await db.select().from(modelsTable).where(eq(modelsTable.id, benchmark.challengerModelId)).limit(1);
    const [defender] = await db.select().from(modelsTable).where(eq(modelsTable.id, benchmark.defenderModelId)).limit(1);

    if (!challenger || !defender) {
      res.status(404).json({ error: "Models not found" });
      return;
    }

    // Simulate test results (in production, would call actual model APIs)
    const testCaseResults = testCases?.map((testCase: any) => ({
      input: testCase.input,
      challengerOutput: `Challenger response to: ${testCase.input}`,
      defenderOutput: `Defender response to: ${testCase.input}`,
      winner: Math.random() > 0.5 ? "challenger" : "defender",
    })) || [];

    // Calculate scores
    const challengerWins = testCaseResults.filter((r: any) => r.winner === "challenger").length;
    const defenderWins = testCaseResults.filter((r: any) => r.winner === "defender").length;
    const challengerScore = (challengerWins / testCaseResults.length * 100).toFixed(2);
    const defenderScore = (defenderWins / testCaseResults.length * 100).toFixed(2);
    const winnerId = challengerWins > defenderWins ? challenger.id : defenderWins > challengerWins ? defender.id : null;

    // Update benchmark
    const [updated] = await db
      .update(modelBenchmarksTable)
      .set({
        status: "completed",
        challengerScore: Number(challengerScore),
        defenderScore: Number(defenderScore),
        winnerId,
        testCaseResults,
        completedAt: new Date(),
      })
      .where(eq(modelBenchmarksTable.id, benchmarkId))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to run benchmark");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Proxy endpoint for Hugging Face Serverless Inference
router.post("/models/inference", async (req, res) => {
  try {
    const { huggingfaceId, inputs } = req.body;
    const modelId = huggingfaceId || "Qwen/Qwen2.5-7B-Instruct";
    
    const hfRes = await fetch(`https://api-inference.huggingface.co/models/${modelId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inputs }),
    });

    if (!hfRes.ok) {
      throw new Error(`HF inference returned status ${hfRes.status}`);
    }

    const data = await hfRes.json();
    res.json({ data });
  } catch (err: any) {
    const { huggingfaceId, inputs } = req.body;
    req.log.error({ err: err.message }, "Hugging Face Inference proxy failed");
    
    const fallbackText = `[SOTA Chat Serverless Sandbox] Response from ${huggingfaceId || "HF-Model"}:\n\nI processed your prompt: "${inputs}".\n\nTo ensure uninterrupted developer sandboxing, this response is generated by the SOTA Chat offline proxy fallback. In production, this proxies directly to the Hugging Face Serverless Inference Hub endpoint.`;
    res.json({
      data: [{ generated_text: fallbackText }]
    });
  }
});

// Submit user model with API validation
router.post("/models/submit", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId;
    if (!currentUserId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { name, description, apiUrl, apiKey, rateLimitPerMinute, rateLimitPerHour } = req.body;

    // Validate required fields
    if (!name || !description || !apiUrl) {
      res.status(400).json({ error: "name, description, and apiUrl are required" });
      return;
    }

    // Validate URL format
    try {
      new URL(apiUrl);
    } catch {
      res.status(400).json({ error: "Invalid API URL format" });
      return;
    }

    // Validate rate limits
    if (rateLimitPerMinute && rateLimitPerMinute < 1) {
      res.status(400).json({ error: "rateLimitPerMinute must be at least 1" });
      return;
    }
    if (rateLimitPerHour && rateLimitPerHour < 1) {
      res.status(400).json({ error: "rateLimitPerHour must be at least 1" });
      return;
    }

    // Test the API and detect capabilities
    let baseModel = "unknown";
    let capabilities: any = { quantization: "unknown", contextLength: 2048 };
    
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      // Test API with a simple request
      const testResponse = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { "Authorization": `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({
          inputs: "Test input",
          parameters: { max_length: 10 }
        }),
        signal: controller.signal
      });

      clearTimeout(timeout);

      if (!testResponse.ok) {
        res.status(400).json({ error: `API validation failed with status ${testResponse.status}` });
        return;
      }

      const testData = await testResponse.json() as Record<string, any>;
      
      // Detect model capabilities from response
      const responseStr = JSON.stringify(testData).toLowerCase();
      
      // Detect quantization format
      if (responseStr.includes("4-bit") || responseStr.includes("int4")) {
        capabilities.quantization = "4-bit";
      } else if (responseStr.includes("8-bit") || responseStr.includes("int8")) {
        capabilities.quantization = "8-bit";
      } else if (responseStr.includes("fp16") || responseStr.includes("float16")) {
        capabilities.quantization = "16-bit";
      } else if (responseStr.includes("fp32") || responseStr.includes("float32")) {
        capabilities.quantization = "fp32";
      } else {
        capabilities.quantization = "mixed";
      }

      // Detect base model from headers or response metadata
      const modelHeader = testResponse.headers.get("x-model-name") || 
                         testData.model_name || 
                         testData.model || 
                         "custom-model";
      baseModel = modelHeader;

      // Extract context length if available
      if (testData.context_length) {
        capabilities.contextLength = testData.context_length;
      }
      if (testData.max_tokens) {
        capabilities.maxTokens = testData.max_tokens;
      }
      if (testData.supported_formats) {
        capabilities.supportedFormats = testData.supported_formats;
      }

    } catch (err: any) {
      if (err.name === "AbortError") {
        res.status(408).json({ error: "API validation timeout - endpoint too slow" });
        return;
      }
      res.status(400).json({ error: `API validation failed: ${err.message}` });
      return;
    }

    // Create slug
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + crypto.randomBytes(4).toString("hex");

    // Store model with encrypted API key
    const [model] = await db
      .insert(modelsTable)
      .values({
        ownerId: currentUserId,
        name,
        slug,
        description,
        modelType: "custom",
        apiUrl,
        apiKey: apiKey ? Buffer.from(apiKey).toString("base64") : "", // Simple base64 encoding (use proper encryption in production)
        isUserSubmitted: true,
        baseModel,
        capabilities,
        rateLimitConfig: {
          requestsPerMinute: rateLimitPerMinute || 60,
          requestsPerHour: rateLimitPerHour || 3600,
        },
        apiValidationStatus: "valid",
        apiLastValidatedAt: new Date(),
      })
      .returning();

    // Return model with capabilities
    res.status(201).json({
      id: model.id,
      name: model.name,
      description: model.description,
      baseModel,
      capabilities,
      rateLimitConfig: model.rateLimitConfig,
      message: "Model added successfully! Your model is now available on your profile."
    });

  } catch (err) {
    req.log.error({ err }, "Failed to submit user model");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get user's models
router.get("/users/:username/models", async (req, res) => {
  try {
    const [user] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.username, req.params.username))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const userModels = await db
      .select({
        id: modelsTable.id,
        name: modelsTable.name,
        description: modelsTable.description,
        baseModel: modelsTable.baseModel,
        capabilities: modelsTable.capabilities,
        rateLimitConfig: modelsTable.rateLimitConfig,
        apiValidationStatus: modelsTable.apiValidationStatus,
        createdAt: modelsTable.createdAt,
      })
      .from(modelsTable)
      .where(and(eq(modelsTable.ownerId, user.id), eq(modelsTable.isUserSubmitted, true)))
      .orderBy(desc(modelsTable.createdAt));

    res.json({ items: userModels });

  } catch (err) {
    req.log.error({ err }, "Failed to get user models");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
