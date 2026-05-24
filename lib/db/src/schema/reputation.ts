import { pgTable, text, integer, timestamp, serial } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const userReputationTable = pgTable("user_reputation", {
  userId: integer("user_id").primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  totalPoints: integer("total_points").notNull().default(0),
  level: text("level").notNull().default("newcomer"),
  title: text("title").notNull().default("AI Explorer"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const reputationEventsTable = pgTable("reputation_events", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  points: integer("points").notNull(),
  referenceId: text("reference_id"),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type UserReputation = typeof userReputationTable.$inferSelect;
export type ReputationEvent = typeof reputationEventsTable.$inferSelect;
