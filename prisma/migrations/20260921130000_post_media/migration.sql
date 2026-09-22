-- Ordered media attached to a post (images and GIFs; linked videos next).
-- Additive with a default, so existing rows and the deployed app are unaffected.
ALTER TABLE "posts" ADD COLUMN "media" JSONB NOT NULL DEFAULT '[]';
