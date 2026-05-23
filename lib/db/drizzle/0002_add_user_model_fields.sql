-- Add new fields to models table for user-submitted models
ALTER TABLE "models" ADD COLUMN "is_user_submitted" boolean NOT NULL DEFAULT false;
ALTER TABLE "models" ADD COLUMN "base_model" text;
ALTER TABLE "models" ADD COLUMN "capabilities" jsonb;
ALTER TABLE "models" ADD COLUMN "rate_limit_config" jsonb;
ALTER TABLE "models" ADD COLUMN "api_validation_status" text DEFAULT 'pending';
ALTER TABLE "models" ADD COLUMN "api_last_validated_at" timestamp;

-- Create index on is_user_submitted for faster queries
CREATE INDEX IF NOT EXISTS idx_models_user_submitted ON "models"("is_user_submitted");
CREATE INDEX IF NOT EXISTS idx_models_owner_id ON "models"("owner_id");
