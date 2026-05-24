import { pgTable, text, integer, timestamp, serial, real, json } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const modelMemoryEntriesTable = pgTable("model_memory_entries", {
  id: serial("id").primaryKey(),
  modelId: text("model_id").notNull(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  entryType: text("entry_type").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  severity: text("severity").notNull().default("info"),
  proofData: json("proof_data"),
  upvotes: integer("upvotes").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  verifiedAt: timestamp("verified_at"),
});

export const modelProfilesTable = pgTable("model_profiles", {
  modelId: text("model_id").primaryKey(),
  displayName: text("display_name").notNull(),
  provider: text("provider"),
  paramCount: text("param_count"),
  releaseDate: text("release_date"),
  totalMemoryEntries: integer("total_memory_entries").notNull().default(0),
  reliabilityScore: real("reliability_score").notNull().default(5.0),
  lastIncidentAt: timestamp("last_incident_at"),
  lastUpdated: timestamp("last_updated").notNull().defaultNow(),
});

export type ModelMemoryEntry = typeof modelMemoryEntriesTable.$inferSelect;
export type ModelProfile = typeof modelProfilesTable.$inferSelect;
