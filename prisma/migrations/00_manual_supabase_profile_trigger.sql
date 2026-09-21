-- Run this once in your Supabase SQL editor (Dashboard > SQL Editor).
-- It creates a trigger that atomically inserts a profile row whenever
-- a new user is created in auth.users, eliminating the race condition
-- between signUp() and the upsert in actions/auth.ts.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  -- updated_at is set explicitly: profiles.updated_at is NOT NULL and Prisma's
  -- @updatedAt only fills it client-side. Omitting it broke every signup with
  -- "Database error creating new user".
  insert into public.profiles (id, full_name, role, updated_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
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
