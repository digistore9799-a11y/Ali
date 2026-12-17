-- PostgREST executes db_pre_request after switching to the request role.
-- The SECURITY DEFINER hook only rate-limits the public order RPC endpoints;
-- grant execution to API roles so unrelated authenticated queries (including
-- the admin profile/role lookup) do not fail with permission denied.
BEGIN;
GRANT EXECUTE ON FUNCTION public.check_order_rate_limit()
  TO anon, authenticated, authenticator;
NOTIFY pgrst, 'reload config';
COMMIT;
