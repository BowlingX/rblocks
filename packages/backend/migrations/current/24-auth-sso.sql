-- Adapted from `@better-auth/sso` (run `pnpm auth:generate-schema`); the
-- columns after "domain" are this app's additional fields. "userId" stays
-- nullable on purpose: rows are created by admins, not registered by a user.

create table app_auth."ssoProvider"
(
    "id"             text                                  not null primary key,
    "issuer"         text                                  not null,
    "oidcConfig"     text,
    "samlConfig"     text,
    "userId"         text references app_auth."user" ("id") on delete set null,
    "providerId"     text                                  not null unique,
    "organizationId" text,
    "domain"         text                                  not null,
    "displayName"    text                                  not null,
    "enabled"        boolean     default true              not null,
    "allowedDomains" jsonb       default '[]'              not null,
    "roleMapping"    jsonb,
    "createdBy"      text references app_auth."user" ("id") on delete set null,
    "createdAt"      timestamptz default CURRENT_TIMESTAMP not null,
    "updatedAt"      timestamptz default CURRENT_TIMESTAMP not null
);

create index "ssoProvider_enabled_idx" on app_auth."ssoProvider" ("enabled");

grant select, insert, update, delete on app_auth."ssoProvider" to ":DB_ROLE_CLIENT";
