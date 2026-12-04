-- Run manually in the Supabase SQL editor (Dashboard > SQL Editor), after
-- 00_manual_supabase_profile_trigger.sql. Idempotent: safe to re-run.
--
-- Extends handle_new_user() for OAuth (Google) sign-ups: also copies the
-- provider's avatar, and falls back to the `name` / `picture` claims when
-- `full_name` / `avatar_url` are absent. ON CONFLICT DO NOTHING keeps existing
-- (email/password) profiles untouched.
--
-- The `handle` is still assigned by the app (ensureProfile in
-- src/app/auth/callback/route.ts), as for password sign-ups.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  -- updated_at is set explicitly: profiles.updated_at is NOT NULL and Prisma's
  -- @updatedAt only fills it client-side.
  insert into public.profiles (id, full_name, avatar_url, role, updated_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    'student',
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
