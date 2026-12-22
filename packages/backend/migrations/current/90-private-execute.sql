-- Postgres grants execute on every new routine to public, so the sweep runs here once every routine exists.
revoke execute on all routines in schema app_private from public;
-- Anonymous callers keep only their explicit grants.
revoke execute on all routines in schema app_public from public;
grant execute on all routines in schema app_public to ":DB_ROLE_USER";

-- Routines of later migrations start out the same. Only the form without a schema can
-- revoke from public; it covers extension functions too, so it follows every extension.
alter default privileges revoke execute on routines from public;
alter default privileges in schema app_public grant execute on routines to ":DB_ROLE_USER";
