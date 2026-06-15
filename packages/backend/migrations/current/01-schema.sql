drop schema if exists app_public cascade;
drop schema if exists app_auth cascade;
drop schema if exists app_private cascade;

create schema app_public;
create schema app_auth;
create schema app_private;

revoke all on schema public from public;
revoke all on schema app_public from public;
revoke all on schema app_auth from public;
revoke all on schema app_private from public;

grant usage on schema app_public to ":DB_ROLE_USER";
grant usage on schema app_auth to ":DB_ROLE_CLIENT";
grant usage on schema app_private to ":DB_ROLE_USER";
grant usage on schema public to ":DB_ROLE_USER";

grant usage on schema app_public to ":DB_ROLE_ANON";

alter schema public OWNER TO :DATABASE_OWNER;
