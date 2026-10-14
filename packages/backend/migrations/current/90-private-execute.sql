-- Postgres grants execute on every new routine to public, and `alter default
-- privileges` cannot revoke that, so the sweep runs here once every routine exists.
revoke execute on all routines in schema app_private from public;
