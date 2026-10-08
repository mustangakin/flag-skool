-- Security hardening flagged by the Supabase advisors (2026-10-07).
--
-- 1. The poll tables were created after the RLS sweep (20260922220000) and were
--    left with RLS off, so anyone holding the public anon key could read and
--    write votes through PostgREST. The app reads them through Prisma, which
--    connects as the table owner and bypasses RLS, so enabling RLS with no
--    policies blocks the REST API without changing app behaviour.
ALTER TABLE "polls" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "poll_options" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "poll_votes" ENABLE ROW LEVEL SECURITY;

-- 2. Two SECURITY DEFINER trigger functions were callable over /rest/v1/rpc by
--    anon and authenticated users. Triggers don't need EXECUTE at fire time,
--    so revoking it only closes the RPC path. Guarded because the functions are
--    created by the manual migrations (00_, 01_) and may be absent locally.
DO $$
BEGIN
  IF to_regprocedure('public.handle_new_user()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
  END IF;
  IF to_regprocedure('public.archive_profile_on_auth_delete()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.archive_profile_on_auth_delete() FROM PUBLIC, anon, authenticated;
  END IF;
END
$$;
