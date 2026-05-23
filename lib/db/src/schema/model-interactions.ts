import { pgTable, serial, text, integer, timestamp, jsonb, unique } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Track likes for HuggingFace models using HF model ID as key
 * Stores both our_likes (Supabase) and syncs with HF likes count
 */
export const modelInteractionsTable = pgTable(
  "model_interactions",
  {
    id: serial("id").primaryKey(),
    // HuggingFace model ID: "meta-llama/Llama-3.1-8B"
    hfModelId: text("hf_model_id").notNull(),
    // Owner of the like
    userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    // Number of likes we track locally
    ourLikes: integer("our_likes").notNull().default(0),
    // HuggingFace official likes count (last synced)
    hfLikes: integer("hf_likes").notNull().default(0),
    // Last time we synced with HF API
    lastSyncedAt: timestamp("last_synced_at"),
    // Model metadata from HF (cached)
    modelMetadata: jsonb("model_metadata").$type<{
      name?: string;
      description?: string;
      tags?: string[];
      author?: string;
      pipeline_tag?: string;
      downloads?: number;
      likes?: number;
    }>(),
    // Badge: "unavailable" if model was deleted from HF
    status: text("status").notNull().default("active"), // "active" | "unavailable"
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    uniq: unique().on(t.hfModelId, t.userId),
  })
);

export const commentStorageTable = pgTable("comment_storage", {
  id: serial("id").primaryKey(),
  // HuggingFace model ID or paper ID
  resourceId: text("resource_id").notNull(),
  // Type of resource: "model" | "paper"
  resourceType: text("resource_type").notNull(),
  // Backblaze B2 file URL
  b2Url: text("b2_url").notNull(),
  // JSON stored in B2: { commentId, userId, content, timestamp }
  b2FileKey: text("b2_file_key").notNull(),
  // Local index for fast retrieval
  authorId: integer("author_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  likesCount: integer("likes_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertModelInteractionSchema = createInsertSchema(modelInteractionsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertModelInteraction = z.infer<typeof insertModelInteractionSchema>;
export type ModelInteraction = typeof modelInteractionsTable.$inferSelect;
export type CommentStorage = typeof commentStorageTable.$inferSelect;
