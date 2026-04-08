drop schema if exists app_public cascade;
drop schema if exists app_auth cascade;

create schema app_public;
create schema app_auth;

revoke all on schema public from public;
revoke all on schema app_public from public;
revoke all on schema app_auth from public;

grant usage on schema app_public to ":DB_ROLE_ANON";
grant usage on schema app_auth to ":DB_ROLE_CLIENT";
grant usage on schema public to ":DB_ROLE_ANON";

alter schema public OWNER TO :DATABASE_OWNER;
