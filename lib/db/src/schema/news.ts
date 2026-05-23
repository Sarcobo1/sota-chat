import { pgTable, serial, text, timestamp, jsonb, integer } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const newsTable = pgTable("news", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  url: text("url").notNull().unique(),
  sourceName: text("source_name").notNull(), // e.g. TechCrunch, OpenAI
  imageUrl: text("image_url"),
  publishedAt: timestamp("published_at").notNull(),
  likesCount: integer("likes_count").notNull().default(0),
  commentsCount: integer("comments_count").notNull().default(0),
  repostsCount: integer("reposts_count").notNull().default(0),
  metadata: jsonb("metadata").$type<{
    author?: string;
    categories?: string[];
  }>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const newsLikesTable = pgTable("news_likes", {
  id: serial("id").primaryKey(),
  newsId: integer("news_id").notNull().references(() => newsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const newsCommentsTable = pgTable("news_comments", {
  id: serial("id").primaryKey(),
  newsId: integer("news_id").notNull().references(() => newsTable.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  likesCount: integer("likes_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const newsRepostsTable = pgTable("news_reposts", {
  id: serial("id").primaryKey(),
  newsId: integer("news_id").notNull().references(() => newsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertNewsSchema = createInsertSchema(newsTable).omit({ id: true, createdAt: true });
export type InsertNews = z.infer<typeof insertNewsSchema>;
export type News = typeof newsTable.$inferSelect;
export type NewsComment = typeof newsCommentsTable.$inferSelect;
