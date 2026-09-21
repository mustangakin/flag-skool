-- Run manually in the Supabase SQL editor (or via pg) AFTER the Prisma migration
-- 20260921120100_profile_archived_at. Idempotent: safe to re-run.
--
-- Deleting a user in Supabase Auth does NOT delete their profile. Instead:
--   1. archive_profile_on_auth_delete() stamps profiles.archived_at, cancels their
--      memberships (so they drop out of member lists, counts, search and the
--      leaderboard) and removes any community admin rights.
--   2. Their posts, comments, payments etc. are kept for investigations.
--   3. purge_archived_profiles() hard-deletes profiles archived longer than the
--      retention window (90 days). It runs daily via pg_cron.
--      Profiles that own a community or a course, or have payment records, are
--      never purged automatically: those are business/financial records and need
--      a human decision.

-- 1. Archive on auth delete ---------------------------------------------------
create or replace function public.archive_profile_on_auth_delete()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.profiles
     set archived_at = now()
   where id = old.id and archived_at is null;

  update public.memberships
     set status = 'canceled'
   where user_id = old.id and status = 'active';

  delete from public.community_admins where user_id = old.id;

  return old;
end;
$$;

drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute procedure public.archive_profile_on_auth_delete();

-- Backfill: profiles left behind by users deleted before this existed.
update public.profiles p
   set archived_at = now()
 where p.archived_at is null
   and not exists (select 1 from auth.users u where u.id = p.id);

update public.memberships m
   set status = 'canceled'
  from public.profiles p
 where m.user_id = p.id and p.archived_at is not null and m.status = 'active';

-- 2. Purge after the retention window -----------------------------------------
create or replace function public.purge_archived_profiles(retention interval default interval '90 days')
returns integer
language plpgsql
security definer set search_path = ''
as $$
declare
  victim uuid;
  purged integer := 0;
begin
  for victim in
    select p.id
      from public.profiles p
     where p.archived_at < now() - retention
       -- The account must still be gone (someone may have been restored).
       and not exists (select 1 from auth.users u where u.id = p.id)
       and not exists (select 1 from public.communities c where c.owner_id = p.id)
       and not exists (select 1 from public.courses c where c.creator_id = p.id)
       and not exists (select 1 from public.payments pay where pay.user_id = p.id)
  loop
    -- Children with ON DELETE RESTRICT, most dependent first. Deleting their
    -- comments/posts cascades to replies and likes on them.
    delete from public.likes           where user_id    = victim;
    delete from public.comments        where author_id  = victim;
    delete from public.posts           where author_id  = victim;
    delete from public.lesson_progress where user_id    = victim;
    delete from public.enrollments     where user_id    = victim;
    delete from public.memberships     where user_id    = victim;
    delete from public.events          where creator_id = victim;
    -- notifications, follows, chat and community_admins cascade from here.
    delete from public.profiles        where id         = victim;
    purged := purged + 1;
  end loop;
  return purged;
end;
$$;

revoke all on function public.purge_archived_profiles(interval) from public, anon, authenticated;

-- 3. Run the purge daily at 03:00 UTC -------------------------------------------
create extension if not exists pg_cron;

select cron.unschedule('purge-archived-profiles')
 where exists (select 1 from cron.job where jobname = 'purge-archived-profiles');

select cron.schedule(
  'purge-archived-profiles',
  '0 3 * * *',
  $$select public.purge_archived_profiles()$$
);
