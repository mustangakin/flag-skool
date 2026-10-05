-- Per-community staff roles: owner | admin | moderator (members have no row).
CREATE TYPE "CommunityRole" AS ENUM ('owner', 'admin', 'moderator');

-- Normalise free-text values before the type change.
UPDATE "community_admins" SET "role" = 'admin' WHERE "role" NOT IN ('owner', 'admin', 'moderator');

ALTER TABLE "community_admins" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "community_admins"
  ALTER COLUMN "role" TYPE "CommunityRole" USING "role"::"CommunityRole";
ALTER TABLE "community_admins" ALTER COLUMN "role" SET DEFAULT 'admin';

-- Exactly one owner per community: communities.owner_id.
UPDATE "community_admins" ca
SET "role" = 'admin'
FROM "communities" c
WHERE ca."community_id" = c."id" AND ca."role" = 'owner' AND ca."user_id" <> c."owner_id";

INSERT INTO "community_admins" ("id", "community_id", "user_id", "role")
SELECT gen_random_uuid(), c."id", c."owner_id", 'owner'
FROM "communities" c
ON CONFLICT ("community_id", "user_id") DO UPDATE SET "role" = 'owner';
