-- Schema for better-auth's `jwt()` and `@better-auth/oauth-provider` plugins

drop table if exists app_auth."oauthClientAssertion" cascade;
drop table if exists app_auth."oauthClientResource" cascade;
drop table if exists app_auth."oauthResource" cascade;
drop table if exists app_auth."oauthConsent" cascade;
drop table if exists app_auth."oauthAccessToken" cascade;
drop table if exists app_auth."oauthRefreshToken" cascade;
drop table if exists app_auth."oauthClient" cascade;
drop table if exists app_auth."jwks" cascade;

create table app_auth."jwks"
(
    "id"         text                                  not null primary key,
    "publicKey"  text                                  not null,
    "privateKey" text                                  not null,
    "createdAt"  timestamptz default CURRENT_TIMESTAMP not null,
    "expiresAt"  timestamptz,
    "alg"        text,
    "crv"        text
);

-- better-auth maps `string[]` to `jsonb` on Postgres (see better-auth/dist/db/get-migration.mjs).
-- We keep these as jsonb so the plugin's kysely adapter can read/write the same column types.
-- The token and consent tables store the OAuth `client_id` value, not the
-- `oauthClient` row id, so their foreign keys target `"clientId"`.
create table app_auth."oauthClient"
(
    "id"                       text                                  not null primary key,
    "clientId"                 text                                  not null unique,
    "clientSecret"             text,
    "disabled"                 boolean     default false,
    "skipConsent"              boolean,
    "enableEndSession"         boolean,
    "subjectType"              text,
    "scopes"                   jsonb,
    "clientCredentialsScopes"  jsonb,
    "clientDiscoveryId"        text,
    "userId"                   text references app_auth."user" ("id") on delete cascade,
    "createdAt"                timestamptz default CURRENT_TIMESTAMP not null,
    "updatedAt"                timestamptz default CURRENT_TIMESTAMP not null,
    "name"                     text,
    "uri"                      text,
    "icon"                     text,
    "contacts"                 jsonb,
    "tos"                      text,
    "policy"                   text,
    "softwareId"               text,
    "softwareVersion"          text,
    "softwareStatement"        text,
    "redirectUris"             jsonb                                 not null,
    "postLogoutRedirectUris"   jsonb,
    "backchannelLogoutUri"     text,
    "backchannelLogoutSessionRequired" boolean,
    "tokenEndpointAuthMethod"  text,
    "applicationType"          text,
    "jwks"                     text,
    "jwksUri"                  text,
    "grantTypes"               jsonb,
    "responseTypes"            jsonb,
    "requirePKCE"              boolean,
    "dpopBoundAccessTokens"    boolean     default false,
    "referenceId"              text,
    "metadata"                 jsonb
);

create table app_auth."oauthRefreshToken"
(
    "id"          text                                  not null primary key,
    "token"       text                                  not null unique,
    "clientId"    text                                  not null references app_auth."oauthClient" ("clientId") on delete cascade,
    "sessionId"   text references app_auth."session" ("id") on delete set null,
    "userId"      text                                  not null references app_auth."user" ("id") on delete cascade,
    "referenceId" text,
    "authorizationCodeId" text,
    "resources"   jsonb,
    "requestedUserInfoClaims" jsonb,
    "expiresAt"   timestamptz                           not null,
    "createdAt"   timestamptz default CURRENT_TIMESTAMP not null,
    "revoked"     timestamptz,
    "rotatedAt"   timestamptz,
    "rotationReplayResponse" text,
    "rotationReplayExpiresAt" timestamptz,
    "authTime"    timestamptz,
    "confirmation" jsonb,
    "scopes"      jsonb                                 not null
);

create table app_auth."oauthAccessToken"
(
    "id"          text                                  not null primary key,
    "token"       text                                  not null unique,
    "clientId"    text                                  not null references app_auth."oauthClient" ("clientId") on delete cascade,
    "sessionId"   text references app_auth."session" ("id") on delete set null,
    "userId"      text references app_auth."user" ("id") on delete cascade,
    "referenceId" text,
    "authorizationCodeId" text,
    "resources"   jsonb,
    "requestedUserInfoClaims" jsonb,
    "refreshId"   text references app_auth."oauthRefreshToken" ("id") on delete set null,
    "expiresAt"   timestamptz                           not null,
    "createdAt"   timestamptz default CURRENT_TIMESTAMP not null,
    "revoked"     timestamptz,
    "confirmation" jsonb,
    "scopes"      jsonb                                 not null
);

create table app_auth."oauthConsent"
(
    "id"          text                                  not null primary key,
    "clientId"    text                                  not null references app_auth."oauthClient" ("clientId") on delete cascade,
    "userId"      text references app_auth."user" ("id") on delete cascade,
    "referenceId" text,
    "resources"   jsonb,
    "requestedUserInfoClaims" jsonb,
    "scopes"      jsonb                                 not null,
    "createdAt"   timestamptz default CURRENT_TIMESTAMP not null,
    "updatedAt"   timestamptz default CURRENT_TIMESTAMP not null
);

create table app_auth."oauthResource"
(
    "id"                            text                                  not null primary key,
    "identifier"                    text                                  not null unique,
    "name"                          text                                  not null,
    "accessTokenTtl"                integer,
    "refreshTokenTtl"               integer,
    "signingAlgorithm"              text,
    "signingKeyId"                  text,
    "allowedScopes"                 jsonb,
    "customClaims"                  jsonb,
    "dpopBoundAccessTokensRequired" boolean     default false,
    "disabled"                      boolean     default false,
    "createdAt"                     timestamptz default CURRENT_TIMESTAMP not null,
    "updatedAt"                     timestamptz default CURRENT_TIMESTAMP not null,
    "policyVersion"                 integer     default 1,
    "metadata"                      jsonb
);

-- enforcePerClientResources rejects a request naming a resource with no row here.
create table app_auth."oauthClientResource"
(
    "id"         text                                  not null primary key,
    "clientId"   text                                  not null references app_auth."oauthClient" ("clientId") on delete cascade,
    "resourceId" text                                  not null references app_auth."oauthResource" ("identifier") on delete cascade,
    "metadata"   jsonb,
    "createdAt"  timestamptz default CURRENT_TIMESTAMP not null
);

-- private_key_jwt assertion JTIs. better-auth never prunes these.
create table app_auth."oauthClientAssertion"
(
    "id"        text        not null primary key,
    "expiresAt" timestamptz not null
);

create index "oauthClient_userId_idx" on app_auth."oauthClient" ("userId");
create index "oauthRefreshToken_clientId_idx" on app_auth."oauthRefreshToken" ("clientId");
create index "oauthRefreshToken_sessionId_idx" on app_auth."oauthRefreshToken" ("sessionId");
create index "oauthRefreshToken_userId_idx" on app_auth."oauthRefreshToken" ("userId");
create index "oauthAccessToken_clientId_idx" on app_auth."oauthAccessToken" ("clientId");
create index "oauthAccessToken_sessionId_idx" on app_auth."oauthAccessToken" ("sessionId");
create index "oauthAccessToken_userId_idx" on app_auth."oauthAccessToken" ("userId");
create index "oauthAccessToken_refreshId_idx" on app_auth."oauthAccessToken" ("refreshId");
create index "oauthConsent_clientId_idx" on app_auth."oauthConsent" ("clientId");
create index "oauthConsent_userId_idx" on app_auth."oauthConsent" ("userId");
create index "oauthRefreshToken_authorizationCodeId_idx" on app_auth."oauthRefreshToken" ("authorizationCodeId");
create index "oauthAccessToken_authorizationCodeId_idx" on app_auth."oauthAccessToken" ("authorizationCodeId");
create index "oauthAccessToken_expiresAt_idx" on app_auth."oauthAccessToken" ("expiresAt");
create index "oauthRefreshToken_expiresAt_idx" on app_auth."oauthRefreshToken" ("expiresAt");
create index "oauthClientResource_resourceId_idx" on app_auth."oauthClientResource" ("resourceId");
create unique index "oauthClientResource_clientId_resourceId_uidx" on app_auth."oauthClientResource" ("clientId", "resourceId");
create index "oauthClientAssertion_expiresAt_idx" on app_auth."oauthClientAssertion" ("expiresAt");

grant select, insert, update, delete on app_auth."jwks" to ":DB_ROLE_CLIENT";
grant select, insert, update, delete on app_auth."oauthClient" to ":DB_ROLE_CLIENT";
grant select, insert, update, delete on app_auth."oauthRefreshToken" to ":DB_ROLE_CLIENT";
grant select, insert, update, delete on app_auth."oauthAccessToken" to ":DB_ROLE_CLIENT";
grant select, insert, update, delete on app_auth."oauthConsent" to ":DB_ROLE_CLIENT";
grant select, insert, update, delete on app_auth."oauthResource" to ":DB_ROLE_CLIENT";
grant select, insert, update, delete on app_auth."oauthClientResource" to ":DB_ROLE_CLIENT";
grant select, insert, update, delete on app_auth."oauthClientAssertion" to ":DB_ROLE_CLIENT";
