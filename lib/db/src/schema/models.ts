import { pgTable, pgEnum, text, integer, timestamp, serial, real, json, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { newsTable } from "./news";

export const claimStatusEnum = pgEnum("claim_status", ["PENDING", "VERIFIED", "DISPUTED"]);

export const claimsTable = pgTable("claims", {
  id: serial("id").primaryKey(),
  targetModel: text("target_model").notNull(),
  metric: text("metric").notNull(),
  sourceUrl: text("source_url"),
  status: claimStatusEnum("status").notNull().default("PENDING"),
  deltaScore: real("delta_score").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const impactVotesTable = pgTable("impact_votes", {
  id: serial("id").primaryKey(),
  newsId: integer("news_id").notNull().references(() => newsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  technicalImportance: integer("technical_importance").notNull(),
  hypeFactor: integer("hype_factor").notNull(),
  authenticity: integer("authenticity").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const userStreaksTable = pgTable("user_streaks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  currentStreak: integer("current_streak").notNull().default(0),
  lastChallengeDate: timestamp("last_challenge_date"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const modelReputationTable = pgTable("model_reputation", {
  id: serial("id").primaryKey(),
  modelName: text("model_name").notNull(),
  developerId: integer("developer_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  reputationScore: integer("reputation_score").notNull().default(0),
  testCount: integer("test_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const modelsTable = pgTable("models", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  architecture: text("architecture"),
  parameterCount: text("parameter_count"),
  modelType: text("model_type").notNull().default("llm"),
  license: text("license"),
  huggingfaceId: text("huggingface_id"),
  downloadUrl: text("download_url"),
  apiUrl: text("api_url"),
  apiKey: text("api_key"), // Encrypted in production
  isFineTuned: boolean("is_fine_tuned").notNull().default(false),
  isUserSubmitted: boolean("is_user_submitted").notNull().default(false),
  baseModelId: integer("base_model_id"),
  baseModel: text("base_model"), // e.g., "llama-2-7b", "mistral-7b"
  capabilities: json("capabilities").$type<{
    quantization?: "4-bit" | "8-bit" | "16-bit" | "fp32" | "mixed";
    contextLength?: number;
    maxTokens?: number;
    supportedFormats?: string[];
  }>(),
  rateLimitConfig: json("rate_limit_config").$type<{
    requestsPerMinute?: number;
    requestsPerHour?: number;
    concurrentRequests?: number;
  }>(),
  apiValidationStatus: text("api_validation_status").default("pending"), // pending, valid, invalid
  apiLastValidatedAt: timestamp("api_last_validated_at"),
  likesCount: integer("likes_count").notNull().default(0),
  downloadsCount: integer("downloads_count").notNull().default(0),
  commentsCount: integer("comments_count").notNull().default(0),
  tags: text("tags").array(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const modelLikesTable = pgTable("model_likes", {
  id: serial("id").primaryKey(),
  modelId: integer("model_id").notNull().references(() => modelsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const modelCommentsTable = pgTable("model_comments", {
  id: serial("id").primaryKey(),
  modelId: integer("model_id").notNull().references(() => modelsTable.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  b2Url: text("b2_url"),
  likesCount: integer("likes_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const modelTestResultsTable = pgTable("model_test_results", {
  id: serial("id").primaryKey(),
  modelId: integer("model_id").notNull().references(() => modelsTable.id, { onDelete: "cascade" }),
  testName: text("test_name").notNull(),
  metrics: json("metrics").$type<Record<string, number>>(),
  inputExample: text("input_example"),
  outputExample: text("output_example"),
  beforeMetrics: json("before_metrics").$type<Record<string, number>>(),
  afterMetrics: json("after_metrics").$type<Record<string, number>>(),
  improvementPercent: real("improvement_percent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const modelBenchmarksTable = pgTable("model_benchmarks", {
  id: serial("id").primaryKey(),
  challengerModelId: integer("challenger_model_id").notNull().references(() => modelsTable.id),
  defenderModelId: integer("defender_model_id").notNull().references(() => modelsTable.id),
  taskDescription: text("task_description").notNull(),
  challengerScore: real("challenger_score"),
  defenderScore: real("defender_score"),
  status: text("status").notNull().default("pending"),
  winnerId: integer("winner_id"),
  testCaseResults: json("test_case_results").$type<Array<{input: string, challengerOutput: string, defenderOutput: string, winner?: string}>>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const insertModelSchema = createInsertSchema(modelsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertModel = z.infer<typeof insertModelSchema>;
export type Model = typeof modelsTable.$inferSelect;
export type ModelBenchmark = typeof modelBenchmarksTable.$inferSelect;
export type ModelTestResult = typeof modelTestResultsTable.$inferSelect;
export type ModelComment = typeof modelCommentsTable.$inferSelect;
export type Claim = typeof claimsTable.$inferSelect;
export type ImpactVote = typeof impactVotesTable.$inferSelect;
export type UserStreak = typeof userStreaksTable.$inferSelect;
export type ModelReputation = typeof modelReputationTable.$inferSelect;
