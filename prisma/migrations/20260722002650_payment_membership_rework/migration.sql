-- Payment can now be a course purchase OR a community membership.
-- DropForeignKey (course FK becomes optional)
ALTER TABLE "payments" DROP CONSTRAINT "payments_course_id_fkey";

-- AlterTable
ALTER TABLE "payments" ALTER COLUMN "course_id" DROP NOT NULL;
ALTER TABLE "payments" ADD COLUMN "community_id" UUID;
ALTER TABLE "payments" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'course';

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE SET NULL ON UPDATE CASCADE;
