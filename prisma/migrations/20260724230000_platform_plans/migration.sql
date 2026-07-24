-- AlterTable: platform plan (Skool-style basic|pro) + trial/subscription state
ALTER TABLE "communities" ADD COLUMN "plan" TEXT NOT NULL DEFAULT 'pro';
ALTER TABLE "communities" ADD COLUMN "plan_interval" TEXT NOT NULL DEFAULT 'monthly';
ALTER TABLE "communities" ADD COLUMN "trial_ends_at" TIMESTAMPTZ;
ALTER TABLE "communities" ADD COLUMN "subscription_ref" TEXT;
ALTER TABLE "communities" ADD COLUMN "subscription_status" TEXT;

-- Backfill: existing communities are grandfathered onto Pro, active (not trialing).
UPDATE "communities" SET "plan" = 'pro', "subscription_status" = 'active';
