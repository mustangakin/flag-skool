-- AlterTable: classroom fields on courses
ALTER TABLE "courses" ADD COLUMN "community_id" UUID;
ALTER TABLE "courses" ADD COLUMN "unlock_level" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "courses" ADD COLUMN "sort_order" INTEGER NOT NULL DEFAULT 0;

-- AlterTable: rich content on lessons
ALTER TABLE "lessons" ADD COLUMN "content_html" TEXT;

-- CreateIndex
CREATE INDEX "courses_community_id_sort_order_idx" ON "courses"("community_id", "sort_order");

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: attach every existing course to the singleton community.
UPDATE "courses"
SET "community_id" = (SELECT "id" FROM "communities" WHERE "slug" = 'flag-skool' LIMIT 1)
WHERE "community_id" IS NULL;
