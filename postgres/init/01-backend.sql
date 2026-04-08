create user rblocks_backend_owner with password 'rblocks_backend_owner' superuser;
create user rblocks_backend_client with password 'rblocks_backend_client';

create role app_anon;
create role app_user;

grant app_anon to app_user;
grant app_user to rblocks_backend_client;

create database rblocks_backend_local owner rblocks_backend_owner;
create database rblocks_backend_test owner rblocks_backend_owner;
create database rblocks_backend_shadow owner rblocks_backend_owner;
create database rblocks_backend_test_shadow owner rblocks_backend_owner;

grant connect on database rblocks_backend_local to rblocks_backend_client;
grant connect on database rblocks_backend_test to rblocks_backend_client;

revoke all on database rblocks_backend_local from public;
revoke all on database rblocks_backend_test from public;
revoke all on database rblocks_backend_shadow from public;
revoke all on database rblocks_backend_test_shadow from public;
