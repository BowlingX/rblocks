-- Postgres grants execute on every new routine to public, and `alter default
-- privileges` cannot revoke that, so the sweep runs here once every routine exists.
revoke execute on all routines in schema app_private from public;
-- Anonymous callers keep only their explicit grants.
revoke execute on all routines in schema app_public from public;
grant execute on all routines in schema app_public to ":DB_ROLE_USER";
