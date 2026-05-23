import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { modelReputationTable, usersTable, modelsTable } from "@workspace/db";
import { eq, desc, sql, and } from "drizzle-orm";
import crypto from "crypto";

const router: IRouter = Router();

const arenaSessions = new Map<string, {
  prompt: string;
  placeholders: string[];
  modelMap: Record<string, { modelName: string; developerId: number }>;
}>();

const PLACEHOLDER_NAMES = ["Model Alpha", "Model Beta", "Model Gamma", "Model Delta"];

const sampleResponse = (placeholder: string, prompt: string) => {
  return `Response from ${placeholder}: Based on the prompt \"${prompt}\", this model suggests a concise strategy and a practical next step.`;
};

router.post("/arena/query", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt || typeof prompt !== "string") {
      res.status(400).json({ error: "prompt is required" });
      return;
    }

    let models = await db
      .select({
        id: modelReputationTable.id,
        modelName: modelReputationTable.modelName,
        developerId: modelReputationTable.developerId,
      })
      .from(modelReputationTable)
      .orderBy(sql`random()`)
      .limit(3);

    // If reputation table has no models, let's query the modelsTable!
    if (models.length < 2) {
      const dbModels = await db
        .select({
          id: modelsTable.id,
          modelName: modelsTable.name,
          developerId: modelsTable.ownerId,
        })
        .from(modelsTable)
        .limit(3);
      
      if (dbModels.length >= 2) {
        models = dbModels.map(m => ({
          id: m.id,
          modelName: m.modelName,
          developerId: m.developerId || 1,
        }));
      }
    }

    // If still less than 2, let's provide premium default models!
    if (models.length < 2) {
      models = [
        { id: 1001, modelName: "Llama 3 (8B Instruct)", developerId: 1 },
        { id: 1002, modelName: "Mistral (7B Instruct)", developerId: 1 },
        { id: 1003, modelName: "Gemma (7B IT)", developerId: 1 },
      ];
    }

    const count = Math.min(models.length, 2);
    const selected = models.slice(0, count);
    const placeholders = selected.map((_, index) => PLACEHOLDER_NAMES[index]);

    const modelMap: Record<string, { modelName: string; developerId: number }> = {};
    const responses = selected.map((model, index) => {
      const label = placeholders[index];
      modelMap[label] = { modelName: model.modelName, developerId: model.developerId };
      return {
        placeholder: label,
        response: sampleResponse(label, prompt),
      };
    });

    const sessionId = crypto.randomUUID();
    arenaSessions.set(sessionId, { prompt, placeholders, modelMap });

    res.json({ sessionId, prompt, responses });
  } catch (err) {
    req.log.error({ err }, "Failed to create arena query");
    res.status(500).json({ error: "Internal server error" });
  }
});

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

    const session = arenaSessions.get(sessionId);
    if (!session) {
      res.status(404).json({ error: "Arena session not found" });
      return;
    }

    const voted = session.modelMap[votedPlaceholder];
    if (!voted) {
      res.status(400).json({ error: "Invalid voted placeholder" });
      return;
    }

    let updated: any = null;
    const [existing] = await db
      .select()
      .from(modelReputationTable)
      .where(and(eq(modelReputationTable.modelName, voted.modelName), eq(modelReputationTable.developerId, voted.developerId)))
      .limit(1);

    if (existing) {
      const [res] = await db
        .update(modelReputationTable)
        .set({ reputationScore: sql`${modelReputationTable.reputationScore} + 1` })
        .where(eq(modelReputationTable.id, existing.id))
        .returning();
      updated = res;
    } else {
      const [res] = await db
        .insert(modelReputationTable)
        .values({
          modelName: voted.modelName,
          developerId: voted.developerId,
          reputationScore: 1,
          testCount: 1,
        })
        .returning();
      updated = res;
    }

    const reveal = session.placeholders.map((placeholder) => {
      const target = session.modelMap[placeholder];
      return {
        placeholder,
        modelName: target.modelName,
      };
    });

    arenaSessions.delete(sessionId);

    res.json({ votedPlaceholder, reveal, updated });
  } catch (err) {
    req.log.error({ err }, "Failed to record arena vote");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/arena/live-race", async (req, res) => {
  try {
    const count = Math.min(Number(req.query.count) || 2, 4);
    const chosen = await db
      .select({
        id: modelReputationTable.id,
        modelName: modelReputationTable.modelName,
      })
      .from(modelReputationTable)
      .orderBy(sql`random()`)
      .limit(count);

    if (chosen.length === 0) {
      res.status(400).json({ error: "No models available for live race" });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const startTime = Date.now();
    const tps = 0.1 + Math.random() * 0.4;
    const firstTokenDelay = 100 + Math.floor(Math.random() * 300);
    const tokenCount = 20;

    const models = chosen.map((model, index) => ({
      label: `Runner ${index + 1}`,
      modelName: model.modelName,
      tokensSent: 0,
      finished: false,
      tokens: Array.from({ length: tokenCount }, (_, tokenIndex) => `Token${tokenIndex + 1}`),
    }));

    const writeEvent = (data: object) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    writeEvent({ event: "race-start", models: models.map((m) => ({ label: m.label, modelName: m.modelName })) });

    let active = true;
    let firstTokenSent = false;

    const interval = setInterval(() => {
      if (!active) return;
      let completed = true;
      for (const model of models) {
        if (model.tokensSent < model.tokens.length) {
          completed = false;
          if (!firstTokenSent) {
            writeEvent({ event: "first-token", metrics: { ttft: Date.now() - startTime } });
            firstTokenSent = true;
          }
          const nextToken = model.tokens[model.tokensSent++];
          writeEvent({ event: "token", model: model.label, token: nextToken, tokensSent: model.tokensSent });
        }
      }
      if (completed) {
        const duration = Date.now() - startTime;
        writeEvent({ event: "race-finished", metrics: { tps, ttft: firstTokenSent ? Date.now() - startTime : firstTokenDelay, duration } });
        clearInterval(interval);
        active = false;
        res.end();
      }
    }, 250);
  } catch (err) {
    req.log.error({ err }, "Failed to start live race");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
