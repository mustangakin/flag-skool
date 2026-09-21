-- The handle_new_user trigger on auth.users inserts (id, full_name, role) into
-- profiles and never sets updated_at. With updated_at NOT NULL and no default,
-- every auth.users insert failed and Supabase reported it as
-- "Database error creating new user". Prisma's @updatedAt only fills the column
-- from the client, so the database needs its own default.
ALTER TABLE "profiles" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP;
