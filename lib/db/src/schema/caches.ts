import { pgTable, serial, text, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Cache HuggingFace API results for 1 hour
 * Stores model metadata to avoid repeated slow HF API calls
 */
export const modelCacheTable = pgTable("model_cache", {
  id: serial("id").primaryKey(),
  // HuggingFace model ID: "meta-llama/Llama-3.1-8B"
  hfModelId: text("hf_model_id").notNull().unique(),
  // Full model metadata from HF API
  metadata: jsonb("metadata").$type<{
    id: string;
    modelId: string;
    name?: string;
    description?: string;
    tags?: string[];
    author?: string;
    private: boolean;
    gated: boolean;
    downloads: number;
    likes: number;
    lastModified: string;
    siblings?: Array<{
      rfilename: string;
      size?: number;
      blob?: string;
    }>;
    pipeline_tag?: string;
  }>().notNull(),
  // Category this model belongs to (based on pipeline_tag)
  category: text("category"), // llm, vision, code, video, image, reasoning, whisper
  // Time when this cache was fetched
  cachedAt: timestamp("cached_at").notNull().defaultNow(),
  // Set to NOW() + 1 hour
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Cache news articles fetched from RSS feeds
 * Prevents repeated slow RSS parsing
 */
export const newsCacheTable = pgTable("news_cache", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  url: text("url").notNull().unique(),
  imageUrl: text("image_url"),
  source: text("source").notNull(), // "techcrunch" | "theverge" | "venturebeat"
  // When article was published
  publishedAt: timestamp("published_at"),
  // When we fetched it
  fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
  // Set to NOW() + 1 hour for expiry
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Cache papers fetched from ArXiv API
 */
export const papersCacheTable = pgTable("papers_cache", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  abstract: text("abstract"),
  authors: text("authors").array(), // Array of author names
  arxivId: text("arxiv_id").notNull().unique(),
  url: text("url").notNull(),
  pdfUrl: text("pdf_url"),
  // Categories from ArXiv: cs.AI, cs.CV, cs.CL, eess.AS
  categories: text("categories").array(),
  // Mapped to our hashtags: #agent, #vision, #code, #whisper
  tags: text("tags").array(),
  publishedDate: timestamp("published_date"),
  // When we fetched it
  fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertModelCacheSchema = createInsertSchema(modelCacheTable).omit({
  id: true,
  createdAt: true,
});
export type InsertModelCache = z.infer<typeof insertModelCacheSchema>;
export type ModelCache = typeof modelCacheTable.$inferSelect;
export type NewsCache = typeof newsCacheTable.$inferSelect;
export type PapersCache = typeof papersCacheTable.$inferSelect;
