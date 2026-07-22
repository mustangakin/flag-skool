-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('active', 'canceled', 'expired');

-- CreateEnum
CREATE TYPE "ThemePref" AS ENUM ('light', 'dark', 'system');

-- AlterTable
ALTER TABLE "profiles"
    ADD COLUMN "handle" TEXT,
    ADD COLUMN "bio" TEXT,
    ADD COLUMN "location" TEXT,
    ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'Africa/Lagos',
    ADD COLUMN "theme" "ThemePref" NOT NULL DEFAULT 'system',
    ADD COLUMN "website_url" TEXT,
    ADD COLUMN "twitter_url" TEXT,
    ADD COLUMN "instagram_url" TEXT,
    ADD COLUMN "youtube_url" TEXT,
    ADD COLUMN "linkedin_url" TEXT,
    ADD COLUMN "points" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "level" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN "last_seen_at" TIMESTAMPTZ,
    ADD COLUMN "online_visible" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "communities" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "about_json" JSONB,
    "cover_image_path" TEXT,
    "gallery_media" JSONB,
    "price_kobo" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "is_private" BOOLEAN NOT NULL DEFAULT true,
    "owner_id" UUID NOT NULL,
    "links" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "communities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'active',
    "payment_id" UUID,
    "joined_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_handle_key" ON "profiles"("handle");

-- CreateIndex
CREATE UNIQUE INDEX "communities_slug_key" ON "communities"("slug");

-- CreateIndex
CREATE INDEX "memberships_community_id_status_idx" ON "memberships"("community_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_community_id_user_id_key" ON "memberships"("community_id", "user_id");

-- AddForeignKey
ALTER TABLE "communities" ADD CONSTRAINT "communities_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
