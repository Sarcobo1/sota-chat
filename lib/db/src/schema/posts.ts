import { pgTable, text, integer, timestamp, serial, json, uniqueIndex, boolean, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const postsTable = pgTable("posts", {
  id: serial("id").primaryKey(),
  authorId: integer("author_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  mediaUrls: json("media_urls").$type<string[]>().default([]),
  metadata: json("metadata").$type<{type: string, title: string, url: string}>(),
  postType: text("post_type").notNull().default("text"),
  tags: text("tags").array(),
  likesCount: integer("likes_count").notNull().default(0),
  repostsCount: integer("reposts_count").notNull().default(0),
  commentsCount: integer("comments_count").notNull().default(0),
  viewsCount: integer("views_count").notNull().default(0),
  parentId: integer("parent_id"),
  requiresProof: boolean("requires_proof").notNull().default(false),
  proofType: text("proof_type"),
  proofData: json("proof_data"),
  proofVerifiedCount: integer("proof_verified_count").notNull().default(0),
  proofScore: real("proof_score").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const postLikesTable = pgTable("post_likes", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => postsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("post_likes_post_user_unique").on(table.postId, table.userId),
]);

export const repostsTable = pgTable("reposts", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => postsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const commentsTable = pgTable("comments", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => postsTable.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  b2Path: text("b2_path"),
  likesCount: integer("likes_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const postViewsTable = pgTable("post_views", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => postsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
  sessionId: text("session_id").notNull(),
  viewedAt: timestamp("viewed_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("post_views_post_session_unique").on(table.postId, table.sessionId),
]);

export const insertPostSchema = createInsertSchema(postsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCommentSchema = createInsertSchema(commentsTable).omit({ id: true, createdAt: true });
export type InsertPost = z.infer<typeof insertPostSchema>;
export type Post = typeof postsTable.$inferSelect;
export type Comment = typeof commentsTable.$inferSelect;
export type PostView = typeof postViewsTable.$inferSelect;
