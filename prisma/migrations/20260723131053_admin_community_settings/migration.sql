-- AlterTable: per-community admin settings
ALTER TABLE "communities" ADD COLUMN "icon_path" TEXT;
ALTER TABLE "communities" ADD COLUMN "rules" TEXT;
ALTER TABLE "communities" ADD COLUMN "keywords" TEXT;
ALTER TABLE "communities" ADD COLUMN "doors_open" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "communities" ADD COLUMN "pricing_type" TEXT NOT NULL DEFAULT 'free';
ALTER TABLE "communities" ADD COLUMN "chat_unlock_level" INTEGER NOT NULL DEFAULT 2;
ALTER TABLE "communities" ADD COLUMN "post_min_level" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "communities" ADD COLUMN "visible_tabs" JSONB;
ALTER TABLE "communities" ADD COLUMN "discovery_listed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "communities" ADD COLUMN "discovery_category" TEXT;
ALTER TABLE "communities" ADD COLUMN "affiliate_pct" INTEGER NOT NULL DEFAULT 0;

-- AlterTable: course access model
ALTER TABLE "courses" ADD COLUMN "access_type" TEXT NOT NULL DEFAULT 'open';
ALTER TABLE "courses" ADD COLUMN "unlock_after_days" INTEGER;

-- CreateTable: per-community admin/role seam (multi-tenant)
CREATE TABLE "community_admins" (
    "id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'admin',
    "notif_prefs" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "community_admins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "community_admins_community_id_user_id_key" ON "community_admins"("community_id", "user_id");

-- CreateIndex
CREATE INDEX "community_admins_user_id_idx" ON "community_admins"("user_id");

-- AddForeignKey
ALTER TABLE "community_admins" ADD CONSTRAINT "community_admins_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_admins" ADD CONSTRAINT "community_admins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: every community owner is an 'owner' admin
INSERT INTO "community_admins" ("id", "community_id", "user_id", "role")
SELECT gen_random_uuid(), "id", "owner_id", 'owner' FROM "communities"
ON CONFLICT ("community_id", "user_id") DO NOTHING;

-- Backfill: existing courses default to level-gate based on unlock_level (>1 => 'level')
UPDATE "courses" SET "access_type" = 'level' WHERE "unlock_level" > 1;
