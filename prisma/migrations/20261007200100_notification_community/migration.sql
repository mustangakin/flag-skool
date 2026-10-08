-- Scope notifications to the community they happened in. Before this, the bell
-- showed every community's notifications and linked them all to the current
-- community's slug, so items from another community opened a 404.
--
-- Idempotent on purpose: the live database already gained the column and the
-- index from an out-of-repo migration (20261007120000_platform_console_payouts_
-- notifications), without a foreign key and without a backfill.
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "community_id" UUID;

-- Backfill from the post, or from the comment's post for comment-only rows.
UPDATE "notifications" n
SET "community_id" = p."community_id"
FROM "posts" p
WHERE n."community_id" IS NULL AND n."post_id" = p."id";

UPDATE "notifications" n
SET "community_id" = p."community_id"
FROM "comments" c
JOIN "posts" p ON p."id" = c."post_id"
WHERE n."community_id" IS NULL AND n."comment_id" = c."id";

-- Rows pointing at a community that no longer exists would block the foreign key.
UPDATE "notifications" SET "community_id" = NULL
WHERE "community_id" IS NOT NULL
  AND "community_id" NOT IN (SELECT "id" FROM "communities");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_community_id_fkey') THEN
    ALTER TABLE "notifications"
      ADD CONSTRAINT "notifications_community_id_fkey"
      FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS "notifications_user_id_community_id_created_at_idx"
  ON "notifications" ("user_id", "community_id", "created_at");
