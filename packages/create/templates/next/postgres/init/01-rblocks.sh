#!/bin/sh
set -eu

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname "${POSTGRES_DB:-postgres}" <<SQL
select format('create role %I', role)
  from unnest(array['rblocks_owner', 'rblocks_client', 'app_anon', 'app_user']) as role
  where not exists (select from pg_roles where rolname = role)
\gexec
alter role postgres password '$POSTGRES_PASSWORD';
alter role rblocks_owner login password '$DB_OWNER_PASSWORD';
alter role rblocks_client login password '$DB_CLIENT_PASSWORD';
grant app_anon to app_user;
grant app_user to rblocks_client;
select 'create database rblocks owner rblocks_owner'
  where not exists (select from pg_database where datname = 'rblocks')
\gexec
revoke all on database rblocks from public;
grant connect on database rblocks to rblocks_client;
SQL
