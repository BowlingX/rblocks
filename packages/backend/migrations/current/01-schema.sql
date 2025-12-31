drop schema if exists app_public cascade;

create schema app_public;

revoke all on schema public from public;
revoke all on schema app_public from public;

grant usage on schema app_public to ":DB_ROLE_CLIENT";
grant usage on schema public to ":DB_ROLE_CLIENT";

alter schema public OWNER TO :DATABASE_OWNER;
