#!/bin/sh
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<SQL
create role rblocks_owner login password '$DB_OWNER_PASSWORD';
create role rblocks_client login password '$DB_CLIENT_PASSWORD';
create role app_anon;
create role app_user;
grant app_anon to app_user;
grant app_user to rblocks_client;
create database rblocks owner rblocks_owner;
revoke all on database rblocks from public;
grant connect on database rblocks to rblocks_client;
SQL
