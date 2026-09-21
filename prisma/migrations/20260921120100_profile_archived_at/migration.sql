-- Soft-delete marker for profiles whose auth account was deleted. The Supabase
-- side (trigger on auth.users, purge job) lives in
-- 01_manual_supabase_profile_archive.sql because it touches the auth schema.
ALTER TABLE "profiles" ADD COLUMN "archived_at" TIMESTAMPTZ;

CREATE INDEX "profiles_archived_at_idx" ON "profiles"("archived_at");
