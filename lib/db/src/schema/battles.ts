import { pgTable, serial, text, integer, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Head-to-head model battles/comparisons
 */
export const battlesTable = pgTable("battles", {
  id: serial("id").primaryKey(),
  // HuggingFace model IDs
  modelAId: text("model_a_id").notNull(), // "meta-llama/Llama-3.1-8B"
  modelBId: text("model_b_id").notNull(), // "mistralai/Mistral-7B"
  // Category: llm, vision, code, video, image, reasoning, whisper
  category: text("category").notNull().default("llm"),
  // Battle metadata
  title: text("title").notNull(),
  description: text("description"),
  // Pre-loaded test cases for users
  defaultPrompts: text("default_prompts").array().default([]),
  // Vote counts
  votesForA: integer("votes_for_a").notNull().default(0),
  votesForB: integer("votes_for_b").notNull().default(0),
  voteCount: integer("vote_count").notNull().default(0),
  // Seed battles status
  isSeeded: boolean("is_seeded").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Track individual votes in battles
 */
export const battleVotesTable = pgTable("battle_votes", {
  id: serial("id").primaryKey(),
  battleId: integer("battle_id").notNull().references(() => battlesTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  // Which model user voted for: "A" | "B"
  votedFor: text("voted_for").notNull(),
  // The prompt used for this battle
  prompt: text("prompt").notNull(),
  // Model responses
  responseA: text("response_a"),
  responseB: text("response_b"),
  // Vote reason/feedback
  feedback: text("feedback"),
  // Metrics if available
  metrics: jsonb("metrics").$type<{
    qualityA?: number;
    qualityB?: number;
    speedA?: number;
    speedB?: number;
  }>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Arena blind taste test sessions
 * Temporary records for anonymous model comparisons
 */
export const arenaSessionsTable = pgTable("arena_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  // Category: llm, vision, code, video, image, reasoning, whisper
  category: text("category").notNull().default("llm"),
  // Random models selected for this session
  modelAId: text("model_a_id").notNull(),
  modelBId: text("model_b_id").notNull(),
  // User's prompt
  prompt: text("prompt").notNull(),
  // Responses (revealed only after vote)
  responseA: text("response_a"),
  responseB: text("response_b"),
  // Vote after blind test
  userVote: text("user_vote"), // null until voted, then "A" or "B"
  // Metadata
  metadata: jsonb("metadata").$type<{
    latencyA?: number;
    latencyB?: number;
    tokensA?: number;
    tokensB?: number;
  }>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  votedAt: timestamp("voted_at"),
});

export const insertBattleSchema = createInsertSchema(battlesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBattle = z.infer<typeof insertBattleSchema>;
export type Battle = typeof battlesTable.$inferSelect;
export type BattleVote = typeof battleVotesTable.$inferSelect;
export type ArenaSession = typeof arenaSessionsTable.$inferSelect;
