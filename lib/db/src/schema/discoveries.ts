import { pgTable, text, integer, timestamp, serial } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const discoveriesTable = pgTable("discoveries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  discoveryType: text("discovery_type").notNull(),
  modelId: text("model_id"),
  title: text("title").notNull(),
  description: text("description"),
  proofUrl: text("proof_url"),
  hash: text("hash").notNull().unique(),
  status: text("status").notNull().default("pending"),
  verifiedAt: timestamp("verified_at"),
  verifiedBy: text("verified_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Discovery = typeof discoveriesTable.$inferSelect;
