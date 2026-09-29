-- Classroom pages get a real Published flag (drafts are admin-only) and their
-- own transcript column. Additive: existing lessons stay published.
ALTER TABLE "lessons" ADD COLUMN "published" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "lessons" ADD COLUMN "transcript" TEXT;
