-- Admins can pin one top-level comment per post. Additive: existing comments stay unpinned.
ALTER TABLE "comments" ADD COLUMN "pinned_at" TIMESTAMPTZ;

-- At most one pinned comment per post. Partial index, so Prisma can't express it in the schema.
CREATE UNIQUE INDEX "comments_one_pinned_per_post" ON "comments" ("post_id") WHERE "pinned_at" IS NOT NULL;
