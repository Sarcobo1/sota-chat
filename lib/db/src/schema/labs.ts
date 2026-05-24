import { pgTable, text, integer, timestamp, serial, real, json } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const userLabsTable = pgTable("user_labs", {
  userId: integer("user_id").primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  bio: text("bio"),
  specializations: text("specializations").array(),
  publicUrl: text("public_url"),
  totalExperiments: integer("total_experiments").notNull().default(0),
  lastActiveAt: timestamp("last_active_at").notNull().defaultNow(),
});

export const labExperimentsTable = pgTable("lab_experiments", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  experimentType: text("experiment_type").notNull(),
  modelIds: text("model_ids").array(),
  status: text("status").notNull().default("draft"),
  resultSummary: text("result_summary"),
  proofData: json("proof_data"),
  visibility: text("visibility").notNull().default("public"),
  upvotes: integer("upvotes").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const labSavedPromptsTable = pgTable("lab_saved_prompts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  prompt: text("prompt").notNull(),
  modelId: text("model_id"),
  tags: text("tags").array(),
  useCase: text("use_case"),
  successRate: real("success_rate"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const labModelComparisonsTable = pgTable("lab_model_comparisons", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  modelIds: text("model_ids").array(),
  criteria: text("criteria").array(),
  results: json("results"),
  conclusion: text("conclusion"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type UserLab = typeof userLabsTable.$inferSelect;
export type LabExperiment = typeof labExperimentsTable.$inferSelect;
export type LabSavedPrompt = typeof labSavedPromptsTable.$inferSelect;
export type LabModelComparison = typeof labModelComparisonsTable.$inferSelect;
