-- Adapted from `@better-auth/cli generate` output (run `pnpm auth:generate-schema`)

create extension if not exists citext;

create table app_auth."user"
(
    "id"               text                                  not null primary key,
    "name"             text                                  not null,
    "email"            citext                                not null unique,
    "emailVerified"    boolean                               not null,
    "image"            text,
    "createdAt"        timestamptz default CURRENT_TIMESTAMP not null,
    "updatedAt"        timestamptz default CURRENT_TIMESTAMP not null,
    "twoFactorEnabled" boolean,
    "role"             text    default 'user',
    "banned"           boolean default false,
    "banReason"        text,
    "banExpires"       timestamptz,
    "locale"           text,
    "timezone"         text
);

create table app_auth."session"
(
    "id"        text                                  not null primary key,
    "expiresAt" timestamptz                           not null,
    "token"     text                                  not null unique,
    "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
    "updatedAt" timestamptz                           not null,
    "ipAddress" text,
    "userAgent" text,
    "userId"    text                                  not null references app_auth."user" ("id") on delete cascade,
    "impersonatedBy" text
);

create table app_auth."account"
(
    "id"                    text                                  not null primary key,
    "accountId"             text                                  not null,
    "providerId"            text                                  not null,
    "userId"                text                                  not null references app_auth."user" ("id") on delete cascade,
    "accessToken"           text,
    "refreshToken"          text,
    "idToken"               text,
    "accessTokenExpiresAt"  timestamptz,
    "refreshTokenExpiresAt" timestamptz,
    "scope"                 text,
    "password"              text,
    "createdAt"             timestamptz default CURRENT_TIMESTAMP not null,
    "updatedAt"             timestamptz                           not null
);

create table app_auth."verification"
(
    "id"         text                                  not null primary key,
    "identifier" text                                  not null,
    "value"      text                                  not null,
    "expiresAt"  timestamptz                           not null,
    "createdAt"  timestamptz default CURRENT_TIMESTAMP not null,
    "updatedAt"  timestamptz default CURRENT_TIMESTAMP not null
);

create table app_auth."twoFactor"
(
    "id"                      text not null primary key,
    "secret"                  text not null,
    "backupCodes"             text not null,
    "userId"                  text not null references app_auth."user" ("id") on delete cascade,
    "verified"                boolean default true,
    "failedVerificationCount" integer,
    "lockedUntil"             timestamptz
);

create table app_auth."passkey"
(
    "id"           text    not null primary key,
    "name"         text,
    "publicKey"    text    not null,
    "userId"       text    not null references app_auth."user" ("id") on delete cascade,
    "credentialID" text    not null,
    "counter"      integer not null,
    "deviceType"   text    not null,
    "backedUp"     boolean not null,
    "transports"   text,
    "createdAt"    timestamptz,
    "aaguid"       text
);

create index "session_userId_idx" on app_auth."session" ("userId");
create index "session_expiresAt_idx" on app_auth."session" ("expiresAt");
create index "account_userId_idx" on app_auth."account" ("userId");
create index "verification_identifier_idx" on app_auth."verification" ("identifier");
-- findVerificationValue sweeps expired rows on every call, including the
-- unauthenticated forget-password path.
create index "verification_expiresAt_idx" on app_auth."verification" ("expiresAt");
create index "twoFactor_secret_idx" on app_auth."twoFactor" ("secret");
create index "twoFactor_userId_idx" on app_auth."twoFactor" ("userId");
create index "passkey_userId_idx" on app_auth."passkey" ("userId");
create index "passkey_credentialID_idx" on app_auth."passkey" ("credentialID");

create or replace function app_private.actor_user_id() returns text
language sql stable security definer set search_path = pg_catalog, public as $$
  select u.id from app_auth."user" u where u.id = app_public.current_user_id();
$$;

comment on function app_private.actor_user_id() is 'The acting user''s row id, or null when the actor holds no account, as for the ops CLI and machine tokens. For columns that reference `app_auth."user"`.';


grant select, insert, update, delete on all tables in schema app_auth to ":DB_ROLE_CLIENT";
alter default privileges in schema app_auth grant select, insert, update, delete on tables to ":DB_ROLE_CLIENT";
