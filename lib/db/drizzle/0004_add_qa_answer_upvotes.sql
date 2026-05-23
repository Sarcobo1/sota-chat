-- Create qa_answer_upvotes table to track which users have upvoted each answer
-- This enforces one upvote per user per answer via composite primary key

CREATE TABLE "qa_answer_upvotes" (
	"answer_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	PRIMARY KEY("answer_id", "user_id")
);
--> statement-breakpoint
-- Add foreign key constraints
ALTER TABLE "qa_answer_upvotes" ADD CONSTRAINT "qa_answer_upvotes_answer_id_fk" FOREIGN KEY ("answer_id") REFERENCES "qa_answers"("id") ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE "qa_answer_upvotes" ADD CONSTRAINT "qa_answer_upvotes_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade;
--> statement-breakpoint
-- Add indexes for fast lookups
CREATE INDEX IF NOT EXISTS "idx_qa_answer_upvotes_answer_id" ON "qa_answer_upvotes"("answer_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_qa_answer_upvotes_user_id" ON "qa_answer_upvotes"("user_id");
