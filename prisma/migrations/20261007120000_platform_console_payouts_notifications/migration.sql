-- Platform console (super admin), community moderation, collect-then-disburse
-- payouts, creators' network, classroom notifications and email digests.

-- Profile: super-admin flag + opt-in digest.
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "is_platform_admin" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "digest_opt_in" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "digest_last_sent_at" TIMESTAMPTZ;

-- Community: moderation status, platform-owned marker, transfer recipient.
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "flag_reason" TEXT;
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "flagged_at" TIMESTAMPTZ;
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "removed_at" TIMESTAMPTZ;
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "is_platform_owned" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "payout_recipient_code" TEXT;
CREATE INDEX IF NOT EXISTS "communities_status_idx" ON "communities"("status");

-- Payment: Paystack processing fee (deducted from the owner's share).
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "processing_fee_kobo" INTEGER;
-- Payment: test-mode marker (set at live cutover; excluded from balances).
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "is_test" BOOLEAN NOT NULL DEFAULT false;

-- Notification: tenant scope + course link.
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "community_id" UUID;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "course_id" UUID;
CREATE INDEX IF NOT EXISTS "notifications_user_id_community_id_created_at_idx"
  ON "notifications"("user_id", "community_id", "created_at");

-- Payouts ledger.
CREATE TABLE IF NOT EXISTS "payouts" (
    "id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "amount_kobo" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reference" TEXT NOT NULL,
    "recipient_code" TEXT NOT NULL,
    "transfer_code" TEXT,
    "failure_reason" TEXT,
    "initiated_by" UUID NOT NULL,
    "is_test" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ,
    CONSTRAINT "payouts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "payouts_reference_key" ON "payouts"("reference");
CREATE INDEX IF NOT EXISTS "payouts_community_id_status_idx" ON "payouts"("community_id", "status");
CREATE INDEX IF NOT EXISTS "payouts_created_at_idx" ON "payouts"("created_at");
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_community_id_fkey"
  FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Staff audit log.
CREATE TABLE IF NOT EXISTS "platform_audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "community_id" UUID,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "platform_audit_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "platform_audit_logs_community_id_created_at_idx"
  ON "platform_audit_logs"("community_id", "created_at");
CREATE INDEX IF NOT EXISTS "platform_audit_logs_created_at_idx" ON "platform_audit_logs"("created_at");
ALTER TABLE "platform_audit_logs" ADD CONSTRAINT "platform_audit_logs_actor_id_fkey"
  FOREIGN KEY ("actor_id") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "platform_audit_logs" ADD CONSTRAINT "platform_audit_logs_community_id_fkey"
  FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Daily activity (DAU/WAU/MAU).
CREATE TABLE IF NOT EXISTS "user_activity_days" (
    "user_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    CONSTRAINT "user_activity_days_pkey" PRIMARY KEY ("user_id", "day")
);
CREATE INDEX IF NOT EXISTS "user_activity_days_day_idx" ON "user_activity_days"("day");
ALTER TABLE "user_activity_days" ADD CONSTRAINT "user_activity_days_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS: these tables are only ever touched server-side through Prisma (whose
-- role bypasses RLS). Enabling RLS with NO policies denies all access through
-- Supabase's anon/authenticated keys — the last line of defense (CLAUDE.md #7).
ALTER TABLE "payouts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_activity_days" ENABLE ROW LEVEL SECURITY;
