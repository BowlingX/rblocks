--! Previous: -
--! Hash: sha1:c15e45bc70470a829e9ea7234a7c363893b4bbbf
--! Message: baseline

--! split: 01-schema.sql
-- This is the rblocks database schema ---

-- General Notes:

-- Fractional-index keys (order_index, sort_path) are declared `collate "C"`:
-- the clients compare them by byte, a libc collation would not.
-- see also https://medium.com/@adarsh2801/understanding-collations-in-postgresql-648e4fa333e1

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

--! split: 02-auth-utils.sql
create type app_public.permission as enum (
  'content_read', 'content_write', 'content_read_published',
  'document_publish', 'publish_read', 'audit_read',
  'asset_read', 'asset_write', 'user_manage', 'schema_sync'
);

comment on type app_public.permission is 'Catalogue of application permissions. Each value names a resource and the action it allows, as `resource_action`.';

--! Included functions/authentication.sql
create or replace function app_public.is_authenticated() returns boolean
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.user_id', true), '') is not null;
end;

comment on function app_public.is_authenticated() is 'Returns true if the current session has an authenticated user.';

grant execute on function app_public.is_authenticated() to ":DB_ROLE_USER";
grant execute on function app_public.is_authenticated() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_id() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.user_id', true), '');
end;

comment on function app_public.current_user_id() is 'Returns the ID of the currently authenticated user, or null if not authenticated.';

grant execute on function app_public.current_user_id() to ":DB_ROLE_USER";
grant execute on function app_public.current_user_id() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_email() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.email', true), '');
end;

comment on function app_public.current_user_email() is 'Returns the email address of the currently authenticated user, or null if not authenticated.';

grant execute on function app_public.current_user_email() to ":DB_ROLE_USER";
grant execute on function app_public.current_user_email() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_name() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.name', true), '');
end;

comment on function app_public.current_user_name() is 'Returns the display name of the currently authenticated user, or null if not authenticated.';

grant execute on function app_public.current_user_name() to ":DB_ROLE_USER";
grant execute on function app_public.current_user_name() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_role() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.role', true), '');
end;

comment on function app_public.current_user_role() is 'Returns the role of the currently authenticated user (e.g. `user`, `admin`), or null if not authenticated.';

grant execute on function app_public.current_user_role() to ":DB_ROLE_USER";
grant execute on function app_public.current_user_role() to ":DB_ROLE_ANON";

create or replace function app_public.current_client_id() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.client_id', true), '');
end;

comment on function app_public.current_client_id() is 'Returns the OAuth client acting on the user''s behalf: the one a delegated access token was issued to, or the app a session was handed off from. Null for a session someone signed in to directly.';

grant execute on function app_public.current_client_id() to ":DB_ROLE_USER";
grant execute on function app_public.current_client_id() to ":DB_ROLE_ANON";

create or replace function app_private.own_session_user_id() returns text
language plpgsql stable set search_path = pg_catalog, public as $$
declare
  v_user_id text := app_public.current_user_id();
begin
  if v_user_id is null or app_public.current_client_id() is not null then
    raise exception 'Only a person''s own signed-in session can do this'
      using errcode = 'insufficient_privilege';
  end if;
  return v_user_id;
end;
$$;

comment on function app_private.own_session_user_id() is 'The user of a session someone signed in to directly. Raises for anonymous callers, for OAuth tokens, delegated or not, and for sessions handed off from an application, so an application cannot act on the account itself.';

grant execute on function app_private.own_session_user_id() to ":DB_ROLE_USER";

create or replace function app_public.current_grantable_scopes() returns text[]
stable parallel safe
begin atomic
  select string_to_array(nullif(current_setting('jwt.claims.grantable_scopes', true), ''), ' ');
end;

comment on function app_public.current_grantable_scopes() is 'The OAuth scopes the caller could hold through its current client: a person''s role within what the client may request, or a machine client''s grant. Null outside bearer requests.';

grant execute on function app_public.current_grantable_scopes() to ":DB_ROLE_USER";

create or replace function app_private.current_actor_json() returns json
stable parallel safe
begin atomic
  select json_build_object(
    'id', current_setting('jwt.claims.user_id', true),
    'email', current_setting('jwt.claims.email', true),
    'name', current_setting('jwt.claims.name', true),
    'role', current_setting('jwt.claims.role', true),
    'permissions', current_setting('jwt.claims.permissions', true),
    'clientId', nullif(current_setting('jwt.claims.client_id', true), '')
  );
end;

comment on function app_private.current_actor_json() is 'Actor envelope for worker jobs that act on behalf of the current user.';

grant execute on function app_private.current_actor_json() to ":DB_ROLE_USER";

create or replace function app_public.current_user_permissions() returns app_public.permission[]
stable parallel safe
begin atomic
  select coalesce(
    array(
      select token::app_public.permission
      from unnest(
        string_to_array(nullif(current_setting('jwt.claims.permissions', true), ''), ' ')
      ) as token
      where token = any(enum_range(null::app_public.permission)::text[])
    ),
    '{}'::app_public.permission[]
  );
end;

comment on function app_public.current_user_permissions() is 'Returns the effective application permission set of the current session (e.g. `{document_publish, publish_read}`), or empty if none. Non-application tokens carried in the session are filtered out.';

grant execute on function app_public.current_user_permissions() to ":DB_ROLE_USER";
grant execute on function app_public.current_user_permissions() to ":DB_ROLE_ANON";

-- RLS policies must call this wrapped in a scalar subquery; `using ((select
-- app_public.has_permission('x')))`. It inlines to a GUC parse, and unwrapped the
-- planner re-evaluates that for every row of every scan. The subquery makes it a
-- one-time InitPlan, which is exact here because the result does not depend on the row.
-- Reads the claim itself: current_user_permissions scans pg_enum and, called from
-- functions with their own search_path, re-plans on every call.
create or replace function app_public.has_permission(p_permission app_public.permission) returns boolean
stable parallel safe
begin atomic
  select coalesce(
    p_permission::text = any(string_to_array(nullif(current_setting('jwt.claims.permissions', true), ''), ' ')),
    false
  );
end;

comment on function app_public.has_permission(app_public.permission) is 'Returns true if the current session holds the named permission (e.g. `document_publish`).';

grant execute on function app_public.has_permission(app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_public.has_permission(app_public.permission) to ":DB_ROLE_ANON";

create or replace function app_private.can_read_content() returns boolean
stable parallel safe
begin atomic
  select coalesce(
    array['content_read', 'content_read_published']
      && string_to_array(nullif(current_setting('jwt.claims.permissions', true), ''), ' '),
    false
  );
end;

comment on function app_private.can_read_content() is 'True if the session can read content — drafts (content_read) or published-only (content_read_published). Used by select RLS on tables both the editor and the public renderer read. Private so it is not exposed as a GraphQL query field.';

grant execute on function app_private.can_read_content() to ":DB_ROLE_USER";

create or replace function app_private.assert_permission(p_permission app_public.permission) returns void as $$
begin
  if not app_public.is_authenticated() then
    raise exception 'Permission denied: authentication required'
      using errcode = 'invalid_authorization_specification';
  end if;
  if not app_public.has_permission(p_permission) then
    raise exception 'Permission denied: % permission required', p_permission
      using errcode = 'insufficient_privilege';
  end if;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

grant execute on function app_private.assert_permission(app_public.permission) to ":DB_ROLE_USER";


-- Raises rather than returning false, so a caller missing the permission is told
-- instead of reading a filtered-to-empty result as "there is nothing here".
-- Callable from a WHERE clause, which `assert_permission` (returning void) is not.
create or replace function app_private.require_permission(p_permission app_public.permission) returns boolean
language plpgsql stable as $$
begin
  perform app_private.assert_permission(p_permission);
  return true;
end;
$$;

comment on function app_private.require_permission(app_public.permission) is 'Boolean form of `assert_permission`, for gating a view or a query predicate.';

grant execute on function app_private.require_permission(app_public.permission) to ":DB_ROLE_USER";

create or replace function app_private.assert_content_write() returns void as $$
begin
  perform app_private.assert_permission('content_write');
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

grant execute on function app_private.assert_content_write() to ":DB_ROLE_USER";
--! EndIncluded functions/authentication.sql

--! split: 03-auth.sql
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
    "timezone"         text,
    "theme"            text,
    "colorScheme"      text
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
create unique index "account_providerId_accountId_uidx" on app_auth."account" ("providerId", "accountId");
create index "verification_identifier_idx" on app_auth."verification" ("identifier");
-- findVerificationValue sweeps expired rows on every call, including the
-- unauthenticated forget-password path.
create index "verification_expiresAt_idx" on app_auth."verification" ("expiresAt");
create index "twoFactor_secret_idx" on app_auth."twoFactor" ("secret");
create unique index "twoFactor_userId_uidx" on app_auth."twoFactor" ("userId");
create index "passkey_userId_idx" on app_auth."passkey" ("userId");
create index "passkey_credentialID_idx" on app_auth."passkey" ("credentialID");

--! Included functions/auth-actor.sql
create or replace function app_private.actor_user_id() returns text
language sql stable security definer set search_path = pg_catalog, public as $$
  select u.id from app_auth."user" u where u.id = app_public.current_user_id();
$$;

comment on function app_private.actor_user_id() is 'The acting user''s row id, a machine client''s service identity included, or null when the actor holds no account, as for the ops CLI. For columns that reference `app_auth."user"`.';
--! EndIncluded functions/auth-actor.sql

grant select, insert, update, delete on all tables in schema app_auth to ":DB_ROLE_CLIENT";
alter default privileges in schema app_auth grant select, insert, update, delete on tables to ":DB_ROLE_CLIENT";

--! split: 04-auth-oauth.sql
-- Schema for better-auth's `jwt()` and `@better-auth/oauth-provider` plugins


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
create unique index "oauthConsent_clientId_userId_referenceId_uidx" on app_auth."oauthConsent" ("clientId", "userId", "referenceId") nulls not distinct;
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

--! split: 05-documents.sql
-- Ahead of every table: the tree search_text generated columns call search_vector.
--! Included functions/search-query.sql
-- Why every caller of prefix_search_query reads through an owner-owned view or runs
-- SECURITY DEFINER: `tsvector @@ tsquery` is not leakproof, and neither is enum
-- comparison, so under the caller's row-level security Postgres refuses to evaluate
-- either before the policy check, which is exactly what using one as an index
-- condition means. Left under RLS, every search scans and detoasts the whole table.
create or replace function app_private.search_normalize(p_term text) returns text as $$
  select regexp_replace(coalesce(p_term, ''), '[^[:alnum:]]+', ' ', 'g')
$$ language sql immutable parallel safe;

comment on function app_private.search_normalize(text) is 'Splits separator-joined text — filenames, slug paths, dotted or hyphenated names — into its parts by collapsing every run of non-alphanumeric characters to a space. The default text parser reads `hero-4-elounda-crete.jpg` as one indivisible host token, so a search for `crete` could never reach it; both the indexed vector and the query run through this so the parts are searchable on their own.';

grant execute on function app_private.search_normalize(text) to ":DB_ROLE_USER";


-- `nullif` rather than a CASE so search_normalize is evaluated once: this runs on
-- every write of every indexed field, including generated-column recomputation.
create or replace function app_private.search_vector(p_text text) returns tsvector
immutable parallel safe
begin atomic
  select to_tsvector('simple', coalesce(p_text, ''))
      || coalesce(
           to_tsvector('simple', nullif(app_private.search_normalize(p_text), coalesce(p_text, ''))),
           ''::tsvector
         );
end;

comment on function app_private.search_vector(text) is 'The indexed search vector for one text field: the raw tokenization, plus the tokenization of its `search_normalize` form when separators make that differ, so both `hero-4-elounda-crete.jpg` and each of its parts are matchable. Text without separators indexes once. Immutable, so generated columns can call it.';

grant execute on function app_private.search_vector(text) to ":DB_ROLE_USER";


create or replace function app_private.prefix_conjunction(p_term text) returns text as $$
  select '(' || string_agg(quote_literal(entry.lexeme) || ':*', ' & ') || ')'
  from unnest(to_tsvector('simple', coalesce(p_term, ''))) as entry
$$ language sql immutable parallel safe;

comment on function app_private.prefix_conjunction(text) is 'Renders one search term as a parenthesized AND of prefix-matched lexemes, or null when the term normalizes to none. quote_literal guards embedded quotes so arbitrary input cannot break the tsquery syntax.';

grant execute on function app_private.prefix_conjunction(text) to ":DB_ROLE_USER";


-- `offset 0` fences the lateral against subquery pull-up, which would otherwise
-- substitute each prefix_conjunction call at every reference site and evaluate it
-- twice over. A chunk with no lexemes raw also has none normalized, so `raw` alone
-- decides whether the term contributes. The caps bound the prefix scans one search can cost.
create or replace function app_private.prefix_search_query(p_term text) returns tsquery as $$
  select string_agg(term.query, ' & ')::tsquery
  from (
    select '(' || concat_ws(' | ', conj.raw, nullif(conj.normalized, conj.raw)) || ')' as query
    from (
        select w.chunk
        from regexp_split_to_table(left(coalesce(p_term, ''), 200), '\s+') with ordinality as w(chunk, n)
        group by w.chunk
        order by min(w.n)
        limit 16
      ) as words,
      lateral (
        select app_private.prefix_conjunction(words.chunk) as raw,
               app_private.prefix_conjunction(app_private.search_normalize(words.chunk)) as normalized
        offset 0
      ) as conj
    where conj.raw is not null
  ) as term
$$ language sql immutable parallel safe;

comment on function app_private.prefix_search_query(text) is 'Builds a prefix-matching AND tsquery from raw user input, shared by asset and document search. Every whitespace-separated term must match; a term matches either as the parser tokenizes it or as its `search_normalize` form, so `hero-4` reaches `hero-4-elounda-crete.jpg` while `example.com` still reaches text indexed without normalization. Reads the first 200 characters and 16 distinct terms. Null when the input normalizes to zero lexemes, which matches nothing.';

grant execute on function app_private.prefix_search_query(text) to ":DB_ROLE_USER";
--! EndIncluded functions/search-query.sql

create type app_private.search_entry as (
  path     jsonpath,
  weight   "char",
  richtext boolean
);

comment on type app_private.search_entry is 'One searchable path of a search spec: a lax JSONPath, its weight, and whether it selects richtext, indexed by its text nodes.';

create type app_private.search_leaf as (
  weight "char",
  body   text
);

comment on type app_private.search_leaf is 'One text value a search entry selected, with the entry''s weight.';

create table app_private.search_spec (
  owner_kind text not null check (owner_kind in ('component', 'document', 'collection')),
  owner_name text not null,
  entries    app_private.search_entry[] not null,
  updated_at timestamptz not null default now(),
  primary key (owner_kind, owner_name)
);

comment on table app_private.search_spec is 'Searchable paths of one component type, document type or collection, synced through `sync_index_spec`.';

--! Included functions/index-spec.sql
-- Richtext takes a second, strict step: a lax `.**` returns every text twice.
create or replace function app_private.search_leaves(
  p_value jsonb,
  p_entries app_private.search_entry[]
) returns setof app_private.search_leaf
language sql immutable parallel safe as $$
  select entry.weight, leaf #>> '{}'
  from unnest(p_entries) as entry
  cross join lateral jsonb_path_query(p_value, entry.path, '{}', true) as found(root)
  cross join lateral jsonb_path_query(
    found.root,
    case when entry.richtext
      then 'strict $.** ? (@."type" == "text")."text"'::jsonpath
      else 'strict $'::jsonpath
    end,
    '{}',
    true
  ) as leaf
  where jsonb_typeof(leaf) in ('string', 'number')
$$;

comment on function app_private.search_leaves(jsonb, app_private.search_entry[]) is 'Text and number values the search entries select from a JSON value, with their entry''s weight; richtext entries yield their text nodes.';


create or replace aggregate app_private.tsvector_agg(tsvector) (
  sfunc = tsvector_concat,
  stype = tsvector,
  initcond = ''
);

comment on aggregate app_private.tsvector_agg(tsvector) is 'Concatenates search vectors, keeping each lexeme''s positions and weights.';


-- A tsvector holds at most 1 MB of lexemes, so the text of each weight is capped.
create or replace function app_private.leaves_search_vector(p_leaves app_private.search_leaf[]) returns tsvector
language sql immutable parallel safe as $$
  select coalesce(
    app_private.tsvector_agg(setweight(app_private.search_vector(text_by_weight.body), text_by_weight.weight)),
    ''
  )
  from (
    select leaf.weight, left(string_agg(leaf.body, ' '), 100000) as body
    from unnest(p_leaves) as leaf
    group by leaf.weight
  ) as text_by_weight
$$;

comment on function app_private.leaves_search_vector(app_private.search_leaf[]) is 'One weighted search vector from selected values; each weight''s text is capped at 100,000 characters.';


create or replace function app_private.lock_index_spec(p_shared boolean default false) returns void
language plpgsql volatile as $$
begin
  if p_shared then
    perform pg_advisory_xact_lock_shared(hashtext('app_private.sync_index_spec'));
  else
    perform pg_advisory_xact_lock(hashtext('app_private.sync_index_spec'));
  end if;
end;
$$;

comment on function app_private.lock_index_spec(boolean) is 'Transaction lock on the index spec: `sync_index_spec` holds it exclusively, writers share it before reading the spec, so no write indexes against fields a sync retires.';


create or replace function app_private.sync_index_spec(p_spec jsonb) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_revision text := p_spec ->> 'revision';
  v_changed integer;
  v_documents_changed boolean;
  v_fields_changed boolean;
begin
  perform app_private.assert_permission('schema_sync');
  perform app_private.lock_index_spec();
  p_spec := p_spec - 'revision';

  with incoming as (
    select owner.kind, entry.key as name, entry.value -> 'search' as search
    from (values ('component', 'components'), ('document', 'documents'), ('collection', 'collections'))
      as owner(kind, field)
    cross join lateral jsonb_each(p_spec -> owner.field) as entry
  ),
  removed as (
    delete from app_private.search_spec s
    where not exists (
      select 1 from incoming i where i.kind = s.owner_kind and i.name = s.owner_name
    )
    returning s.owner_kind
  ),
  upserted as (
    insert into app_private.search_spec as s (owner_kind, owner_name, entries)
    select i.kind, i.name, coalesce(entries.list, '{}')
    from incoming i
    cross join lateral (
      select array_agg(
        ((e ->> 'path')::jsonpath, (e ->> 'weight')::"char", (e ->> 'richtext')::boolean)::app_private.search_entry
        order by n
      )
      from jsonb_array_elements(i.search) with ordinality as t(e, n)
    ) as entries(list)
    on conflict (owner_kind, owner_name) do update
      set entries = excluded.entries, updated_at = now()
      where s.entries::text is distinct from excluded.entries::text
    returning s.owner_kind
  ),
  changed as (
    select owner_kind from removed
    union all
    select owner_kind from upserted
  )
  select count(*) filter (where owner_kind <> 'collection'), coalesce(bool_or(owner_kind <> 'collection'), false)
  into v_changed, v_documents_changed
  from changed;

  update app_private.index_field
  set retired_at = now()
  where document_type is not null and retired_at is null
    and not (coalesce(p_spec -> 'documents', '{}') ? document_type);
  v_fields_changed := found;
  v_fields_changed := coalesce((
    select bool_or(app_private.sync_index_fields(null, entry.key, entry.value -> 'values'))
    from jsonb_each(coalesce(p_spec -> 'documents', '{}')) as entry
  ), false) or v_fields_changed;

  if v_documents_changed then
    perform graphile_worker.add_job('reindexSearch', '{"part": "search"}'::json,
      queue_name := 'reindex', job_key := 'reindex-search:documents', job_key_mode := 'replace');
  end if;
  if v_fields_changed then
    perform graphile_worker.add_job('reindexSearch', '{"part": "meta"}'::json,
      queue_name := 'reindex', job_key := 'reindex-meta:documents', job_key_mode := 'replace');
  end if;
  v_changed := v_changed + v_fields_changed::integer + app_private.sync_collections(p_spec -> 'collections');
  perform app_private.record_site_schema(coalesce(v_revision, 'spec:' || md5(p_spec::text)));
  return v_changed;
end;
$$;

comment on function app_private.sync_index_spec(jsonb) is 'Stores the content index spec an app derives from its schemas: search specs of component types, document types and collections, the indexed meta fields of document types, and the collections with their indexed fields. Queues reindexes for what changed and returns how many types and collections changed. Records the spec''s `revision`, or `spec:` and the md5 of the spec without one, as the site schema revision. Needs `schema_sync`.';

grant execute on function app_private.sync_index_spec(jsonb) to ":DB_ROLE_USER";
--! EndIncluded functions/index-spec.sql


create type app_public.document_status as enum (
  'draft', 'published', 'changed'
);

create table app_public.document (
  id         uuid primary key not null default uuidv7(),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table app_public.document is 'A page or symbol''s identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes.';
comment on column app_public.document.deleted_at is 'Set when the document is orphaned (no longer referenced by any tree node). The content is retained and restorable.';
create index document_deleted_at_idx on app_public.document (deleted_at) where deleted_at is not null;

alter table app_public.document enable row level security;

create policy document_select on app_public.document
  for select using ((select app_private.can_read_content()));

-- Writes go through definer functions only: a raw delete would cascade live pages away.
grant select on table app_public.document to ":DB_ROLE_USER";

create type app_public.publish_history_action as enum (
  'publish', 'unpublish'
);


create table app_public.document_variant (
  id                    uuid primary key not null default uuidv7(),
  document_id           uuid not null references app_public.document(id) on delete cascade,
  display_name          text not null,
  start_at              timestamptz,
  end_at                timestamptz,
  order_index           text collate "C" not null default 'a0',
  data                  bytea not null,
  current_content       jsonb,
  current_metadata      jsonb,
  content_hash          text,
  published_data        jsonb,
  published_metadata    jsonb,
  published_at          timestamptz,
  published_by          text references app_auth."user"(id) on delete set null,
  status                app_public.document_status not null default 'draft',
  search_text           tsvector not null default '',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint document_variant_window_check
    check (start_at is null or end_at is null or start_at < end_at)
);

create index document_variant_search_text_gin_idx
  on app_public.document_variant using gin (search_text);

create index document_variant_resolver_idx
  on app_public.document_variant (document_id, order_index desc, start_at desc, id)
  where status in ('published', 'changed');

-- Serves baseline_variant_id: the resolver index above is partial and doesn't
-- cover draft-only documents. Measured on 20k documents: 34.7s without this, 282ms with it.
create index document_variant_baseline_idx
  on app_public.document_variant (document_id, order_index, id);

comment on table app_public.document_variant is E'@behavior -insert -update -delete\nA scheduled (time-windowed) variant of a document. Every document has at least one variant; the "baseline" is the one with the lowest `orderIndex`.';
comment on column app_public.document_variant.order_index is 'Fractional index string for sibling ordering; higher key = higher priority at resolution time. The lowest-`orderIndex` row is the baseline variant.';
comment on constraint document_variant_window_check on app_public.document_variant is 'A window with start_at >= end_at would never serve (end_at is exclusive).';
-- PostGraphile V5 attribute behaviors need the `attribute:` scope to expose document_id for filtering/ordering.
comment on column app_public.document_variant.document_id is E'@behavior +attribute:filterBy +attribute:orderBy';
comment on column app_public.document_variant.content_hash is E'@behavior -attribute:select\nsha256 of canonical `JSON` of (`current_content` + `current_metadata`). Used for the publishing pipeline.';
comment on column app_public.document_variant.search_text is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nSearch vector over the draft''s searchable metadata fields and component props. Server-side only.';

comment on column app_public.document_variant.data is E'@behavior -attribute:select\nGC-compacted Yjs binary of the live editing state. Read by Hocuspocus via direct SQL and by the gated resolvedDocument resolver — never selected as a GraphQL field.';
comment on column app_public.document_variant.current_content is E'@behavior -attribute:select\nDraft static content. Served only through the permission-gated resolvedDocument resolver, never as a raw field.';
comment on column app_public.document_variant.current_metadata is E'@behavior -attribute:select\nDraft metadata snapshot. Served only through the gated resolvedDocument resolver.';

alter table app_public.document_variant enable row level security;

create policy document_variant_select_published on app_public.document_variant
  for select using (
    (select app_public.has_permission('content_read'))
    or (status in ('published', 'changed') and (select app_public.has_permission('content_read_published')))
  );
create policy document_variant_update on app_public.document_variant
  for update using ((select app_public.has_permission('content_write')));

-- Hocuspocus persists drafts as the request role; every other write goes through a definer function.
grant select, update (data, current_content, current_metadata, content_hash, updated_at)
  on table app_public.document_variant to ":DB_ROLE_USER";


create type app_public.reference_kind as enum ('symbol', 'asset', 'link', 'item');

comment on type app_public.reference_kind is 'What content references: a `symbol` it embeds, an `asset` it places, a document it has a `link` to, or a collection `item`.';

-- The asset and collection item foreign keys follow their tables in 17-assets.sql and 32-collections.sql.
create table app_public.content_ref (
  id             uuid primary key not null default uuidv7(),
  variant_id     uuid references app_public.document_variant(id) on delete cascade,
  source_item_id uuid,
  kind           app_public.reference_kind not null,
  asset_id       uuid,
  document_id    uuid,
  item_id        uuid,
  in_draft       boolean not null default false,
  in_published   boolean not null default false,

  constraint content_ref_unique
    unique nulls not distinct (variant_id, source_item_id, kind, asset_id, document_id, item_id),
  constraint content_ref_document_fkey
    foreign key (document_id) references app_public.document(id) on delete cascade,
  constraint content_ref_source_check check (num_nonnulls(variant_id, source_item_id) = 1),
  constraint content_ref_target_check check (
    (kind = 'asset' and asset_id is not null and num_nulls(document_id, item_id) = 2) or
    (kind in ('symbol', 'link') and document_id is not null and num_nulls(asset_id, item_id) = 2) or
    (kind = 'item' and item_id is not null and num_nulls(asset_id, document_id) = 2)
  ),
  constraint content_ref_scope_check check (in_draft or in_published)
);

-- All lead with a uuid: uuid_eq is leakproof, so they stay usable under RLS.
-- The flags are in no index, which keeps publish flips HOT.
create index content_ref_asset_idx
  on app_public.content_ref (asset_id) where asset_id is not null;
create index content_ref_document_idx
  on app_public.content_ref (document_id) where document_id is not null;
create index content_ref_item_idx
  on app_public.content_ref (item_id) where item_id is not null;
create index content_ref_source_item_idx
  on app_public.content_ref (source_item_id) where source_item_id is not null;

comment on index app_public.content_ref_asset_idx is 'Serves `Asset.usages` and the published asset lookups. Usable as an index condition under row level security because uuid equality is leakproof.';
comment on index app_public.content_ref_document_idx is 'Serves `Document.usages` and the symbol cleanup lookup.';
comment on index app_public.content_ref_item_idx is 'Serves `CollectionItem.usages` and the publish reference warnings.';
comment on index app_public.content_ref_source_item_idx is 'Serves `CollectionItem.references` and the reference sync of item writes.';
comment on table app_public.content_ref is E'@interface mode:single type:kind\n@type asset name:AssetReference attributes:asset_id\n@type symbol name:SymbolReference attributes:document_id\n@type link name:DocumentLinkReference attributes:document_id\n@type item name:ItemReference attributes:item_id\n@behavior -insert -update -delete -query:resource:list -query:resource:connection\nOne thing a document variant or a collection item references, typed by what it points at. Maintained by the server from the content; read it through `DocumentVariant.references`, `CollectionItem.references` and the `usages` of assets, documents and items.';
comment on column app_public.content_ref.variant_id is 'The variant whose content holds the reference. Null when a collection item holds it.';
comment on column app_public.content_ref.source_item_id is 'The collection item whose data holds the reference. Null when a variant holds it.';
comment on column app_public.content_ref.kind is 'Reference type discriminator: `symbol`, `asset`, `link` or `item`.';
comment on column app_public.content_ref.asset_id is 'The referenced asset. Null for other kinds.';
comment on column app_public.content_ref.document_id is 'The referenced symbol or linked document. Null for other kinds.';
comment on column app_public.content_ref.item_id is 'The referenced collection item. Null for other kinds.';
comment on column app_public.content_ref.in_draft is E'@behavior +attribute:filterBy\nTrue while the draft holds the reference.';
comment on column app_public.content_ref.in_published is E'@behavior +attribute:filterBy\nTrue while the live content holds the reference. The only rows visible with `content_read_published` alone.';
comment on constraint content_ref_variant_id_fkey on app_public.content_ref is E'@foreignFieldName references';
comment on constraint content_ref_document_fkey on app_public.content_ref is E'@foreignFieldName usages';

alter table app_public.content_ref enable row level security;

grant select on table app_public.content_ref to ":DB_ROLE_USER";

create table app_private.stale_variant_refs (
  variant_id uuid primary key references app_public.document_variant(id) on delete cascade
);

comment on table app_private.stale_variant_refs is 'Variants whose content was stored without its references. The next store or the publish of the variant writes them.';

--! Included functions/variant-refs.sql
create or replace function app_private.write_variant_refs(
  p_variant uuid,
  p_kinds   app_public.reference_kind[],
  p_ids     uuid[]
) returns void as $$
begin
  perform app_private.lock_ref_targets(p_kinds, p_ids);

  with next as (
    select r.kind, r.asset_id, r.document_id, r.item_id
    from app_private.resolve_ref_targets(
      array_fill(p_variant, array[cardinality(p_kinds)]), p_kinds, p_ids
    ) r
  ),
  stale as (
    select r.id, r.in_published
    from app_public.content_ref r
    where r.variant_id = p_variant and r.in_draft
      and not exists (
        select 1 from next n
        where n.kind = r.kind
          and (n.asset_id, n.document_id, n.item_id) is not distinct from (r.asset_id, r.document_id, r.item_id)
      )
  ),
  gone as (
    delete from app_public.content_ref r
    using stale s where r.id = s.id and not s.in_published
  ),
  kept as (
    update app_public.content_ref r
    set in_draft = false
    from stale s where r.id = s.id and s.in_published
  )
  insert into app_public.content_ref (variant_id, kind, asset_id, document_id, item_id, in_draft)
  select p_variant, n.kind, n.asset_id, n.document_id, n.item_id, true
  from next n
  on conflict on constraint content_ref_unique
    do update set in_draft = true
    where not app_public.content_ref.in_draft;

  delete from app_private.stale_variant_refs where variant_id = p_variant;
end;
$$ language plpgsql volatile;

comment on function app_private.write_variant_refs(uuid, app_public.reference_kind[], uuid[]) is 'The write behind `sync_variant_refs`, without a permission check.';


create or replace function app_private.sync_variant_refs(
  p_variant uuid,
  p_kinds   app_public.reference_kind[],
  p_ids     uuid[]
) returns void as $$
begin
  perform app_private.assert_content_write();
  perform app_private.write_variant_refs(p_variant, p_kinds, p_ids);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.sync_variant_refs(uuid, app_public.reference_kind[], uuid[]) is 'Replaces the draft references of a variant with the given parallel kind and target arrays, writing only the difference. Requires `content_write`.';

grant execute on function app_private.sync_variant_refs(uuid, app_public.reference_kind[], uuid[]) to ":DB_ROLE_USER";


create or replace function app_private.mark_variant_refs_stale(p_variant uuid) returns void as $$
begin
  perform app_private.assert_content_write();
  insert into app_private.stale_variant_refs (variant_id) values (p_variant) on conflict do nothing;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.mark_variant_refs_stale(uuid) is 'Records that the draft references of a variant could not be written with its content. Requires `content_write`.';

grant execute on function app_private.mark_variant_refs_stale(uuid) to ":DB_ROLE_USER";


create or replace function app_private.publish_variant_refs(p_variant uuid)
returns void as $$
  delete from app_public.content_ref
  where variant_id = p_variant and not in_draft;

  update app_public.content_ref
  set in_published = true
  where variant_id = p_variant and in_draft and not in_published;
$$ language sql volatile;

comment on function app_private.publish_variant_refs(uuid) is 'Makes the published references of a variant equal to its draft references.';


create or replace function app_private.unpublish_variant_refs(p_variant uuid)
returns void as $$
  delete from app_public.content_ref
  where variant_id = p_variant and not in_draft;

  update app_public.content_ref
  set in_published = false
  where variant_id = p_variant and in_published;
$$ language sql volatile;

comment on function app_private.unpublish_variant_refs(uuid) is 'Drops the published references of a variant, keeping its draft references.';


create or replace function app_private.copy_draft_refs(p_from uuid, p_to uuid)
returns void as $$
  insert into app_public.content_ref (variant_id, kind, asset_id, document_id, item_id, in_draft)
  select p_to, r.kind, r.asset_id, r.document_id, r.item_id, true
  from app_public.content_ref r
  where r.variant_id = p_from and r.in_draft
  on conflict on constraint content_ref_unique do nothing;
$$ language sql volatile;

comment on function app_private.copy_draft_refs(uuid, uuid) is 'Gives a variant seeded from another variant''s content the draft references of that variant.';


create or replace function app_public.variants_publishing_assets(p_asset_ids uuid[])
returns setof app_public.document_variant as $$
  select v.*
  from app_public.document_variant v
  where exists (
    select 1 from app_public.content_ref r
    where r.variant_id = v.id and r.in_published and r.asset_id = any (p_asset_ids)
  )
$$ language sql stable;

comment on function app_public.variants_publishing_assets(uuid[]) is 'The variants whose published content places any of the given assets, each once. Works for callers that may not read the assets themselves, such as a cache invalidation client with `content_read_published`.';

grant execute on function app_public.variants_publishing_assets(uuid[]) to ":DB_ROLE_USER";
--! EndIncluded functions/variant-refs.sql

--! Included functions/document-variant-status.sql
create or replace function app_private.document_variant_status_trigger() returns trigger as $$
begin
  if NEW.content_hash is distinct from OLD.content_hash and OLD.status = 'published' then
    NEW.status := 'changed';
  end if;
  return NEW;
end;
$$ language plpgsql;
--! EndIncluded functions/document-variant-status.sql

create trigger document_variant_status_auto_update
  before update on app_public.document_variant
  for each row
  execute function app_private.document_variant_status_trigger();

-- 2,000 pages of 40 nodes: 15 KB vectors, 4.4 MB GIN (whole-JSON jsonb_to_tsvector: 30 KB, 11 MB).
-- 500-node page: 8.6 ms (whole-JSON: 15 ms).
--! Included functions/document-search-vector.sql
-- `jit = off`: JSONPath set functions push the estimate past the JIT threshold (500-node page: compile ~180 ms, run ~12 ms).
create or replace function app_private.document_search_vector(
  p_content jsonb,
  p_metadata jsonb
) returns tsvector
language sql stable parallel safe set jit = off as $$
  with recursive node(value) as (
    select root from jsonb_path_query(p_content, 'strict $.root[*]', '{}', true) as root
    union all
    select child
    from node, jsonb_path_query(node.value, 'strict $.children[*]', '{}', true) as child
  ),
  leaf as (
    select l
    from node
    join app_private.search_spec s
      on s.owner_kind = 'component' and s.owner_name = node.value ->> 'type'
    cross join lateral app_private.search_leaves(node.value -> 'props', s.entries) as l
    union all
    select l
    from app_private.search_spec s
    cross join lateral app_private.search_leaves(p_metadata -> 'fields', s.entries) as l
    where s.owner_kind = 'document' and s.owner_name = p_metadata ->> 'type'
  )
  select app_private.leaves_search_vector(array(select l from leaf))
$$;

comment on function app_private.document_search_vector(jsonb, jsonb) is 'Search vector of a document variant from its searchable node props and meta fields, per the synced search spec.';


-- Every writer of draft content sets content_hash; restores clear it.
create or replace function app_private.tg__document_variant_search_text() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if tg_op = 'UPDATE'
     and new.content_hash is not null
     and new.content_hash is not distinct from old.content_hash then
    return new;
  end if;
  perform app_private.lock_index_spec(p_shared => true);
  new.search_text := app_private.document_search_vector(new.current_content, new.current_metadata);
  return new;
end;
$$;

comment on function app_private.tg__document_variant_search_text() is 'Recomputes a variant''s search vector when its draft content or metadata changes.';


-- The share lock makes a concurrent meta write wait for, or win against, the batch's value rows;
-- `nowait` keeps the batch out of deadlocks with writers that lock several variants, and the worker retries it.
create or replace function app_private.reindex_documents_batch(p_after uuid, p_limit int, p_part text default null) returns uuid
language plpgsql volatile set jit = off as $$
declare
  v_ids uuid[];
begin
  select array_agg(id order by id) into v_ids
  from (
    select id from app_public.document_variant
    where p_after is null or id > p_after
    order by id
    limit p_limit
    for share nowait
  ) as batch;
  if v_ids is null then
    return null;
  end if;
  if p_part is distinct from 'meta' then
    update app_public.document_variant v
    set search_text = fresh.search_text
    from (
      select id, app_private.document_search_vector(current_content, current_metadata) as search_text
      from app_public.document_variant
      where id = any (v_ids)
    ) as fresh
    where v.id = fresh.id and v.search_text is distinct from fresh.search_text;
  end if;
  if p_part is distinct from 'search' then
    perform app_private.index_document_variants(v_ids, false);
    perform app_private.index_document_variants(v_ids, true);
  end if;
  return v_ids[cardinality(v_ids)];
end;
$$;

comment on function app_private.reindex_documents_batch(uuid, int, text) is 'Recomputes the search vectors (`p_part` `search`), the meta value rows (`meta`) or both (null) of the next `p_limit` variants after `p_after`, writing only changes. Returns the batch''s last id, or null when done.';
--! EndIncluded functions/document-search-vector.sql

create trigger _100_document_variant_search_text
  before insert or update of current_content, current_metadata on app_public.document_variant
  for each row
  execute function app_private.tg__document_variant_search_text();


-- "Every document keeps at least one variant" is enforced only in
-- `app_public.delete_document_variant`, not a constraint trigger: non-deferred
-- would block the `document` CASCADE delete; deferred skips rolled-back test transactions.

--! Included functions/graphql-subscription.sql
-- TG_ARGV: [0] event ('create'|'update'|'delete'), [1] topic template,
-- [2] optional column whose value replaces '$1' in the template.
-- The payload is only {event, id}; the subscription plan re-reads the row, so
-- NOTIFY stays under its 8KB limit.

create or replace function app_private.tg__graphql_subscription()
returns trigger language plpgsql as $$
declare
  v_process_new bool := TG_OP = 'INSERT' or TG_OP = 'UPDATE';
  v_process_old bool := TG_OP = 'UPDATE' or TG_OP = 'DELETE';
  v_event text := TG_ARGV[0];
  v_topic_template text := TG_ARGV[1];
  v_attribute text := case when TG_NARGS > 2 then TG_ARGV[2] else null end;
  v_record record;
  v_sub text;
  v_topic text;
  v_last_topic text;
begin
  for i in 0..1 loop
    if i = 0 and v_process_new then v_record := new;
    elsif i = 1 and v_process_old then v_record := old;
    else continue;
    end if;

    if v_attribute is not null then
      execute 'select ($1).' || quote_ident(v_attribute)
        using v_record into v_sub;
    end if;
    v_topic := case
      when v_sub is not null then replace(v_topic_template, '$1', v_sub)
      else v_topic_template
    end;

    -- Skip the duplicate notify when an UPDATE touches the same topic in both
    -- old and new (typical for non-scoped channels).
    if v_topic is distinct from v_last_topic then
      v_last_topic := v_topic;
      perform pg_notify(v_topic, json_build_object(
        'event', v_event,
        'id', v_record.id
      )::text);
    end if;
  end loop;
  return v_record;
end;
$$;


-- Statement-level: one statement often rewrites a node and its whole subtree
-- (move, re-slug, reorder), and one event per row floods every editor.
create or replace function app_private.tg__graphql_tree_update()
returns trigger language plpgsql as $$
declare
  v_roots jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'event', case when exists (select 1 from new_rows c where c.parent_id = n.id) then 'subtree' else 'update' end,
    'id', n.id
  )), '[]')
  into v_roots
  from new_rows n
  where not exists (select 1 from new_rows p where p.id = n.parent_id);

  if jsonb_array_length(v_roots) > 50 then
    perform pg_notify(TG_ARGV[0], json_build_object('event', 'refresh', 'id', null)::text);
  else
    perform pg_notify(TG_ARGV[0], r::text) from jsonb_array_elements(v_roots) r;
  end if;
  return null;
end;
$$;

comment on function app_private.tg__graphql_tree_update() is 'Announces a tree statement once per changed subtree: `update` for a single row, `subtree` for a node rewritten with its descendants (clients refetch that subtree), `refresh` when more than 50 subtrees changed.';


-- Statement-level: a cascade runs one delete statement per deleted parent, and
-- only the top of the deleted branch still has a live parent (or none).
create or replace function app_private.tg__graphql_tree_delete()
returns trigger language plpgsql as $$
declare
  v_id uuid;
begin
  for v_id in execute format(
    'select o.id from old_rows o
     where o.parent_id is null
        or exists (select 1 from %I.%I t where t.id = o.parent_id)',
    TG_TABLE_SCHEMA, TG_TABLE_NAME
  ) loop
    perform pg_notify(TG_ARGV[0], json_build_object('event', 'delete', 'id', v_id)::text);
  end loop;
  return null;
end;
$$;

comment on function app_private.tg__graphql_tree_delete() is 'Announces a tree delete once per deleted branch: only the top-most deleted row gets a `delete` event, and clients drop its descendants with it.';


create or replace function app_private.tg__graphql_tree_insert()
returns trigger language plpgsql as $$
begin
  if current_setting('app.tree_events_deferred', true) = 'on' then
    return null;
  end if;
  perform pg_notify(TG_ARGV[0], json_build_object('event', 'create', 'id', new.id)::text);
  return null;
end;
$$;

comment on function app_private.tg__graphql_tree_insert() is 'Announces an inserted tree row as `create`, unless the transaction deferred tree events to announce a whole branch at once.';


create or replace function app_private.tg__date_at_commit() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  execute format('update %I.%I set %I = clock_timestamp() where id = $1', tg_table_schema, tg_table_name, tg_argv[0])
    using new.id;
  return null;
end;
$$;

comment on function app_private.tg__date_at_commit() is 'For a deferred constraint trigger: sets the row''s column `TG_ARGV[0]` to the end of its transaction, when the change goes live. A replay by time would miss a change dated earlier in a long transaction.';
--! EndIncluded functions/graphql-subscription.sql


-- Narrowed to *settings* columns: Hocuspocus writes `data`/`content_hash` on
-- every keystroke and would blow up the per-variant cache tag otherwise.
create trigger _900_graphql_variant_doc_insert
  after insert on app_public.document_variant
  for each row execute function app_private.tg__graphql_subscription('create', 'document_variant:doc:$1', 'document_id');
create trigger _900_graphql_variant_doc_update
  after update of start_at, end_at, display_name, order_index, status
  on app_public.document_variant
  for each row execute function app_private.tg__graphql_subscription('update', 'document_variant:doc:$1', 'document_id');
create trigger _900_graphql_variant_doc_delete
  after delete on app_public.document_variant
  for each row execute function app_private.tg__graphql_subscription('delete', 'document_variant:doc:$1', 'document_id');


create type app_public.create_from_template_result as (
  document_id uuid,
  type        text
);

--! Included functions/document-create.sql
create or replace function app_public.create_document_with_content(
  p_row_id uuid,
  p_data bytea
) returns app_public.document_variant as $$
declare
  v_doc app_public.document;
  v_variant app_public.document_variant;
begin
  perform app_private.assert_content_write();

  insert into app_public.document (id) values (p_row_id)
  on conflict (id) do nothing
  returning * into v_doc;

  if v_doc.id is null then
    select * into v_doc from app_public.document where id = p_row_id;
  end if;

  insert into app_public.document_variant
    (id, document_id, display_name, data, order_index)
  values (v_doc.id, v_doc.id, 'Default', p_data, 'a0')
  on conflict (id) do nothing
  returning * into v_variant;

  if v_variant.id is null then
    select * into v_variant from app_public.document_variant where id = v_doc.id;
  end if;

  return v_variant;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.create_document_with_content(uuid, bytea) is 'Creates a document and its baseline variant in one call. The baseline variant deliberately shares the document''s id, so a collaboration room keyed by that id resolves to it; later variants do not.';

grant execute on function app_public.create_document_with_content(uuid, bytea) to ":DB_ROLE_USER";

create or replace function app_private.baseline_variant_id(p_document_id uuid)
returns uuid
language sql stable as $$
  select id from app_public.document_variant
  where document_id = p_document_id
  order by order_index, id
  limit 1;
$$;

grant execute on function app_private.baseline_variant_id(uuid) to ":DB_ROLE_USER";

create or replace function app_private.synced_baseline_variant_id(p_document_id uuid)
returns uuid
language sql stable as $$
  select id from app_public.document_variant
  where id = app_private.baseline_variant_id(p_document_id)
    and current_content is not null;
$$;

create or replace function app_public.create_document_from_template(
  p_row_id uuid,
  p_template_id uuid
) returns app_public.create_from_template_result as $$
declare
  v_baseline uuid;
  v_data bytea;
  v_type text;
  v_result app_public.create_from_template_result;
begin
  perform app_private.assert_content_write();

  select dv.id, dv.data, dv.current_metadata->>'type'
    into v_baseline, v_data, v_type
  from app_public.document_variant dv
  where dv.id = app_private.baseline_variant_id(p_template_id);

  if v_data is null then
    raise exception 'Template % not found', p_template_id using errcode = 'no_data_found';
  end if;

  perform app_public.create_document_with_content(p_row_id, v_data);
  update app_public.document_variant d
  set current_content = t.current_content, current_metadata = t.current_metadata
  from app_public.document_variant t
  where d.id = p_row_id and t.id = v_baseline and d.current_content is null;
  perform app_private.copy_draft_refs(v_baseline, p_row_id);

  v_result.document_id := p_row_id;
  v_result.type := v_type;
  return v_result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.create_document_from_template(uuid, uuid) is 'Creates a document by copying the baseline content and draft meta of an existing template, returning the new document id and the template''s page type.';

grant execute on function app_public.create_document_from_template(uuid, uuid) to ":DB_ROLE_USER";
--! EndIncluded functions/document-create.sql

create domain app_public.variant_pins as uuid[]
  constraint variant_pins_max check (cardinality(value) <= 100);

comment on domain app_public.variant_pins is 'Up to 100 variant ids.';

create type app_public.document_variant_context as (
  at       timestamptz,
  variants app_public.variant_pins
);

comment on type app_public.document_variant_context is 'Which variant a read shows per document. `at` (now when null) selects among the variants whose window contains it; the highest `orderIndex` wins, ties by the latest `startAt`. `variants` pins variants that win for their own document regardless of their window. A document without a matching variant is left out.';
comment on column app_public.document_variant_context.at is 'The moment whose variants a read shows; now when null.';
comment on column app_public.document_variant_context.variants is 'Up to 100 variant ids that win for their own document.';

--! Included functions/document-variant-pick.sql
-- Callers pass `p_live` as a literal so the live branch folds and the partial `document_variant_resolver_idx`
-- applies. 2,000 documents: 9 ms live, 11 ms draft; 125 ms when a subquery argument blocks inlining.
create or replace function app_private.document_variant_pick(
  p_document_id uuid,
  p_live boolean,
  p_at timestamptz,
  p_pins uuid[]
) returns setof app_public.document_variant
language sql stable rows 1 as $$
  select v.*
  from app_public.document_variant v
  where v.document_id = p_document_id
    and (p_live or (select app_public.has_permission('content_read')))
    and (not p_live or (v.status in ('published', 'changed') and v.published_data is not null))
    and (
      v.id = any (p_pins)
      or (
        (v.start_at is null or v.start_at <= coalesce(p_at, now()))
        and (v.end_at is null or v.end_at > coalesce(p_at, now()))
      )
    )
  order by v.id = any (p_pins) desc nulls last, v.order_index desc, v.start_at desc nulls last, v.id
  limit 1
$$;

comment on function app_private.document_variant_pick(uuid, boolean, timestamptz, uuid[]) is 'The variant a read shows for a document: a pinned variant, else the one with the highest order whose window contains `p_at` (now when null), ties by latest start. Live reads (`p_live`) consider published variants only; draft reads every variant and need `content_read`. No row when nothing matches.';

grant execute on function app_private.document_variant_pick(uuid, boolean, timestamptz, uuid[]) to ":DB_ROLE_USER";
--! EndIncluded functions/document-variant-pick.sql

--! Included functions/document-variants.sql
create or replace function app_public.create_document_variant(
  p_document_id  uuid,
  p_display_name text,
  p_variant_id   uuid default null,
  p_start_at     timestamptz default null,
  p_end_at       timestamptz default null,
  p_order_index  text default null
) returns app_public.document_variant as $$
declare
  v_variant  app_public.document_variant;
  v_baseline app_public.document_variant;
  v_id       uuid := coalesce(p_variant_id, uuidv7());
begin
  perform app_private.assert_content_write();

  -- Lock the parent so a concurrent create/delete can't move the baseline
  -- between the guard below and the insert.
  perform 1 from app_public.document where id = p_document_id for no key update;

  -- Readers page variants by 100 and take that page as complete.
  if (select count(*) from app_public.document_variant where document_id = p_document_id) >= 100 then
    raise exception 'A document holds at most 100 variants' using errcode = 'BL018';
  end if;

  -- Seed the new variant from the document's baseline variant's binary so the
  -- Yjs editor opens with that state instead of a blank document.
  select * into v_baseline
  from app_public.document_variant
  where id = app_private.baseline_variant_id(p_document_id);
  if not found then
    raise exception 'document % has no variants yet', p_document_id;
  end if;

  if p_order_index is null or p_order_index collate "C" > v_baseline.order_index then
    p_order_index := app_private.place_order_key('app_public.document_variant', 'document_id', p_document_id, p_order_index);
  end if;

  -- A key at or below the baseline's re-baselines the document, which is a
  -- reorder in effect and gated the same way.
  if p_order_index collate "C" <= v_baseline.order_index then
    perform app_private.assert_publisher();
  end if;

  insert into app_public.document_variant
    (id, document_id, display_name, start_at, end_at, order_index, data,
     current_content, current_metadata)
  values (v_id, p_document_id, p_display_name, p_start_at, p_end_at,
          p_order_index, v_baseline.data,
          v_baseline.current_content, v_baseline.current_metadata)
  returning * into v_variant;

  perform app_private.copy_draft_refs(v_baseline.id, v_id);

  return v_variant;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.create_document_variant(uuid, text, uuid, timestamptz, timestamptz, text) is 'Creates a new variant of a document, seeded from the baseline variant. Pass `pVariantId` to pre-allocate the ID client-side. `pOrderIndex` is a fractional key among the document''s variants: null places the variant last, and a key above the baseline''s that another variant holds places it right after that variant. A key at or below the baseline''s makes the new variant the baseline and needs `document_publish`, like any reorder; with `content_write` alone the key must sort above the baseline''s. An optional `pStartAt`/`pEndAt` schedule window may be set at creation; the variant stays an unpublished draft either way. A document holds at most 100 variants (`BL018`).';

grant execute on function app_public.create_document_variant(uuid, text, uuid, timestamptz, timestamptz, text) to ":DB_ROLE_USER";


create or replace function app_public.update_document_variant_settings(
  p_variant_id    uuid,
  p_display_name  text default null,
  p_start_at      timestamptz default null,
  p_end_at        timestamptz default null,
  p_clear_start   boolean default false,
  p_clear_end     boolean default false,
  p_order_index   text default null
) returns app_public.document_variant as $$
declare
  v_variant app_public.document_variant;
begin
  -- A reorder can move the baseline, so it takes the document lock create_document_variant relies on.
  if p_order_index is not null then
    perform 1 from app_public.document d
    join app_public.document_variant v on v.document_id = d.id
    where v.id = p_variant_id
    for no key update of d;
  end if;

  select * into v_variant
  from app_public.document_variant
  where id = p_variant_id
  for update;
  if v_variant.id is null then
    raise exception 'variant % not found', p_variant_id;
  end if;

  if p_order_index collate "C" > (
    select order_index from app_public.document_variant
    where id = app_private.baseline_variant_id(v_variant.document_id)
  ) then
    p_order_index := app_private.place_order_key('app_public.document_variant', 'document_id', v_variant.document_id, p_order_index, p_variant_id);
  end if;

  -- Draft variants serve nobody, so their author may adjust them. Order
  -- changes always escalate: a key below the baseline's would re-baseline
  -- the document, which affects live resolution.
  if p_order_index is not null or v_variant.status <> 'draft' then
    perform app_private.assert_publisher();
  else
    perform app_private.assert_content_write();
  end if;

  update app_public.document_variant
  set display_name = coalesce(p_display_name, display_name),
      start_at = case
        when p_clear_start then null
        when p_start_at is not null then p_start_at
        else start_at
      end,
      end_at = case
        when p_clear_end then null
        when p_end_at is not null then p_end_at
        else end_at
      end,
      order_index = coalesce(p_order_index, order_index),
      updated_at = now()
  where id = p_variant_id
  returning * into v_variant;

  return v_variant;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.update_document_variant_settings(uuid, text, timestamptz, timestamptz, boolean, boolean, text) is 'Updates `displayName` / `startAt` / `endAt` / `orderIndex` for a variant. Use `pClearStart` / `pClearEnd` to set null (omitting the field keeps the existing value). `pOrderIndex` null means "leave unchanged"; a key after the baseline key that another variant holds lands right after that variant. Renaming or rescheduling an unpublished draft needs `content_write`; any order change, or touching a published variant, needs `document_publish`.';

grant execute on function app_public.update_document_variant_settings(uuid, text, timestamptz, timestamptz, boolean, boolean, text) to ":DB_ROLE_USER";


-- Enforces "every document keeps at least one variant" at the function level.
-- See the comment in 05-documents.sql for why a constraint trigger isn't a
-- better fit (cascade vs test-transaction interaction).
create or replace function app_public.delete_document_variant(
  p_variant_id uuid
) returns void as $$
declare
  v_doc_id uuid;
begin
  perform app_private.assert_publisher();

  select document_id into v_doc_id
  from app_public.document_variant
  where id = p_variant_id;
  if v_doc_id is null then
    raise exception 'variant % not found', p_variant_id;
  end if;

  -- lock the parent so concurrent deletes can't both pass the survivor check
  perform 1 from app_public.document where id = v_doc_id for no key update;

  if not exists (
    select 1 from app_public.document_variant
    where document_id = v_doc_id and id <> p_variant_id
  ) then
    raise exception 'cannot delete the last remaining variant of document %', v_doc_id
      using errcode = 'check_violation';
  end if;

  delete from app_public.document_variant where id = p_variant_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.delete_document_variant(uuid) is 'Deletes a variant; refuses to remove a document''s last remaining variant.';

grant execute on function app_public.delete_document_variant(uuid) to ":DB_ROLE_USER";


create or replace function app_public.resolve_default_variant(
  p_document_id uuid,
  p_at          timestamptz default now()
) returns app_public.document_variant
language sql stable as $$
  select v.*
  from app_public.document_variant v
  where v.id = coalesce(
    (select p.id from app_private.document_variant_pick(p_document_id, true, p_at, null) p),
    app_private.baseline_variant_id(p_document_id)
  );
$$;

comment on function app_public.resolve_default_variant(uuid, timestamptz) is 'The variant the editor opens for a document: the one live at the given moment (now when null), else the baseline. Null only when the document has no variants.';

grant execute on function app_public.resolve_default_variant(uuid, timestamptz) to ":DB_ROLE_USER";


create or replace function app_public.document_resolved_variant(
  p_document  app_public.document,
  p_context   app_public.document_variant_context default null,
  p_published boolean default true
) returns app_public.document_variant
language sql stable as $$
  select v.*
  from app_private.document_variant_pick(p_document.id, p_published, (p_context).at, (p_context).variants) v
$$;

comment on function app_public.document_resolved_variant(app_public.document, app_public.document_variant_context, boolean) is 'The variant a read shows for this document under `pContext`: live (`pPublished`, the default) among published variants, or the draft among all variants, which needs `content_read`. Null when no variant matches.';

grant execute on function app_public.document_resolved_variant(app_public.document, app_public.document_variant_context, boolean) to ":DB_ROLE_USER";


create or replace function app_public.document_variant_draft_metadata(
  v app_public.document_variant
) returns jsonb
language sql stable as $$
  select v.current_metadata where (select app_public.has_permission('content_read'))
$$;

comment on function app_public.document_variant_draft_metadata(app_public.document_variant) is 'The draft metadata. Null before the variant''s first sync and without `content_read`.';

grant execute on function app_public.document_variant_draft_metadata(app_public.document_variant) to ":DB_ROLE_USER";
--! EndIncluded functions/document-variants.sql


create table app_public.document_publish_history (
  id           uuid primary key not null default uuidv7(),
  document_id  uuid not null references app_public.document(id) on delete cascade,
  variant_id   uuid references app_public.document_variant(id) on delete set null,
  publish_id   uuid,
  content      jsonb,
  metadata     jsonb,
  data         bytea,
  ref_kinds    app_public.reference_kind[] not null default '{}',
  ref_ids      uuid[] not null default '{}',
  action       app_public.publish_history_action not null,
  created_by   text references app_auth."user"(id) on delete set null,
  published_by text references app_auth."user"(id) on delete set null,
  created_at   timestamptz not null default now()
);

create index publish_history_document_idx on app_public.document_publish_history(document_id, created_at desc);
create index publish_history_variant_idx on app_public.document_publish_history(variant_id, created_at desc) where variant_id is not null;
create index publish_history_publish_idx on app_public.document_publish_history(publish_id) where publish_id is not null;

comment on table app_public.document_publish_history is 'History of publish operations for documents, with the published content and metadata snapshot per publish.';
comment on column app_public.document_publish_history.variant_id is E'@behavior +attribute:filterBy\nThe specific variant this history entry covers. Nullable for unpublish rows that don''t target a specific variant.';
comment on column app_public.document_publish_history.publish_id is 'The publish (if any) that produced this history row. Null for unpublish entries.';
comment on column app_public.document_publish_history.content is 'The static content (root tree + props) that was published in this entry.';
comment on column app_public.document_publish_history.metadata is 'Metadata snapshot (name, type, custom fields) at the moment of publish.';
comment on column app_public.document_publish_history.ref_kinds is E'@behavior -attribute:select -attribute:insert -attribute:update -attribute:filterBy -attribute:orderBy\nKinds of the references the published content held, parallel to `ref_ids`. Restored with the content.';
comment on column app_public.document_publish_history.ref_ids is E'@behavior -attribute:select -attribute:insert -attribute:update -attribute:filterBy -attribute:orderBy\nTargets of the references the published content held, parallel to `ref_kinds`.';
comment on column app_public.document_publish_history.created_by is 'The user who made the change this entry published or unpublished. Null once the user was deleted.';
comment on column app_public.document_publish_history.published_by is 'The user who submitted the publish that produced this entry. Null once the user was deleted.';
comment on column app_public.document_publish_history.data is 'Binary snapshot of the document at publish time, used to restore it to this state. Null for unpublish entries.';

alter table app_public.document_publish_history enable row level security;

create policy publish_history_select on app_public.document_publish_history
  for select using ((select app_public.has_permission('content_read')));

grant select on app_public.document_publish_history to ":DB_ROLE_USER";

--! Included functions/document-history.sql
create or replace function app_public.document_publish_history_previous(h app_public.document_publish_history)
returns app_public.document_publish_history stable
begin atomic
  select p.* from app_public.document_publish_history p
  where p.document_id = h.document_id and p.variant_id is not distinct from h.variant_id
    and p.action = 'publish' and (p.created_at, p.id) < (h.created_at, h.id)
  order by p.created_at desc, p.id desc limit 1;
end;

comment on function app_public.document_publish_history_previous(app_public.document_publish_history) is 'The publish entry of the same variant right before this one, for comparing versions. Null for the first published version.';

grant execute on function app_public.document_publish_history_previous(app_public.document_publish_history) to ":DB_ROLE_USER";
--! EndIncluded functions/document-history.sql

--! split: 06-document-tree.sql
create extension if not exists ltree;
create extension if not exists unaccent;

--! Included functions/tree-helpers.sql
create or replace function app_private.slugify(p_text text) returns text
language sql stable as $$
  select regexp_replace(
    regexp_replace(
      lower(public.unaccent('public.unaccent'::regdictionary, coalesce(p_text, ''))),
      '[^a-z0-9._~-]+', '-', 'g'
    ),
    '^[-._~]+|[-._~]+$', '', 'g'
  )
$$;

comment on function app_private.slugify(text) is 'URL-safe slug of a display name: accents stripped, lowercased, runs of other characters collapsed to `-`. Empty when nothing URL-safe is left.';


create or replace function app_private.lock_tree(p_table regclass, p_shared boolean default false) returns void
language plpgsql volatile as $$
begin
  if p_table in ('app_public.document_tree'::regclass, 'app_public.symbol_tree'::regclass) then
    perform app_private.get_or_create_current_publish();
  end if;
  if p_shared then
    perform pg_advisory_xact_lock_shared(hashtext('app_private.tree'), p_table::oid::int);
  else
    perform pg_advisory_xact_lock(hashtext('app_private.tree'), p_table::oid::int);
  end if;
end;
$$;

comment on function app_private.lock_tree(regclass, boolean) is 'Transaction lock serializing path rewrites of a tree, taken before its rows are read: inserts share it, rewrites hold it exclusively, and no transaction upgrades a shared hold. Publishable trees take the draft publish first, creating it when missing, in the order collection writes take it.';


create or replace function app_private.place_tree_order_key(
  p_table regclass,
  p_parent_id uuid,
  p_key text default null,
  p_node_id uuid default null
) returns text as $$
begin
  -- Tree inserts share the tree lock, so placements below one parent take their own.
  perform pg_advisory_xact_lock(hashtext('app_private.tree_children'), hashtext(p_table::text || '/' || coalesce(p_parent_id::text, '')));
  return app_private.place_order_key(p_table, 'parent_id', p_parent_id, p_key, p_node_id);
end;
$$ language plpgsql volatile;

comment on function app_private.place_tree_order_key(regclass, uuid, text, uuid) is 'The order key of node `p_node_id` below `p_parent_id` (null: the root) in a tree table: `p_key`, or the key right after another child holding it; after the last child for a null key. Holds a transaction lock that serializes placements below that parent.';


create or replace function app_private.add_tree_node_impl(
  p_table regclass,
  p_parent_id uuid,
  p_slug text,
  p_document_id uuid default null,
  p_order_index text default null,
  p_node_type text default null,
  p_name text default '',
  p_ref_column text default 'document_id',
  p_permission app_public.permission default 'content_write',
  p_icon text default null
) returns uuid as $$
begin
  return app_private.add_tree_node_with_id_impl(
    p_table, uuidv7(), p_parent_id, p_slug, p_document_id, p_order_index, p_node_type, p_name,
    p_ref_column, p_permission, p_icon
  );
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.add_tree_node_with_id_impl(
  p_table regclass,
  p_id uuid,
  p_parent_id uuid,
  p_slug text,
  p_document_id uuid,
  p_order_index text,
  p_node_type text,
  p_name text,
  p_ref_column text default 'document_id',
  p_permission app_public.permission default 'content_write',
  p_icon text default null
) returns uuid as $$
declare
  id_label text := replace(p_id::text, '-', '_');
  parent_path ltree;
  parent_slug_path text;
  parent_sort_path text collate "C";
  new_path ltree;
  new_slug_path text;
  new_sort_path text collate "C";
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_permission(p_permission);

  perform app_private.lock_tree(p_table, p_shared => true);
  p_order_index := app_private.place_tree_order_key(p_table, p_parent_id, p_order_index);
  if p_node_type = 'folder' and coalesce(p_slug, '') = '' then
    p_slug := coalesce(nullif(app_private.slugify(p_name), ''), substr(md5(random()::text), 1, 8));
  end if;

  if p_parent_id is not null then
    execute format(
      'select path, slug_path, sort_path from %s where id = $1',
      p_table
    ) into parent_path, parent_slug_path, parent_sort_path
    using p_parent_id;
    if parent_path is null then
      raise exception 'Parent node % does not exist', p_parent_id using errcode = 'BL026';
    end if;

    new_path := parent_path || id_label::ltree;
    new_slug_path := case
      when parent_slug_path is null or parent_slug_path = '' then p_slug
      else parent_slug_path || '/' || p_slug
    end;
    new_sort_path := parent_sort_path || '/' || p_order_index;
  else
    new_path := id_label::ltree;
    new_slug_path := p_slug;
    new_sort_path := p_order_index;
  end if;

  if p_node_type is not null then
    execute format(
      'insert into %1$s (id, parent_id, %2$I, path, slug, slug_path, order_index, sort_path, node_type, name, created_by, updated_by%3$s)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::%1$s_node_type, $10, $11, $11%4$s)
       on conflict (id) do nothing',
      p_table, p_ref_column,
      -- asset_tree has no icon column, so it is only named when one is set.
      case when p_icon is null then '' else ', icon' end,
      case when p_icon is null then '' else ', $12' end
    ) using p_id, p_parent_id, p_document_id, new_path, p_slug, new_slug_path, p_order_index, new_sort_path, p_node_type, p_name, user_id, p_icon;
  else
    execute format(
      'insert into %1$s (id, parent_id, %2$I, path, slug, slug_path, order_index, sort_path, name, created_by, updated_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
       on conflict (id) do nothing',
      p_table, p_ref_column
    ) using p_id, p_parent_id, p_document_id, new_path, p_slug, new_slug_path, p_order_index, new_sort_path, p_name, user_id;
  end if;

  return p_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.move_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  old_path ltree;
  old_sort_path text collate "C";
  new_parent_path ltree;
  new_parent_slug_path text;
  new_parent_sort_path text collate "C";
  new_path ltree;
  new_slug_path text;
  new_sort_path text collate "C";
  node_slug text;
  final_order_index text collate "C";
  id_label text := replace(p_node_id::text, '-', '_');
  user_id text := current_setting('jwt.claims.user_id', true);
  is_descendant boolean;
begin
  perform app_private.assert_permission(p_permission);

  perform app_private.lock_tree(p_table);
  execute format(
    'select path, sort_path, slug, order_index from %s where id = $1',
    p_table
  ) into strict old_path, old_sort_path, node_slug, final_order_index
  using p_node_id;

  final_order_index := app_private.place_tree_order_key(
    p_table, p_new_parent_id, coalesce(p_new_order_index, final_order_index), p_node_id
  );

  if p_new_parent_id is not null then
    execute format(
      'select exists(select 1 from %s where id = $1 and path <@ $2)',
      p_table
    ) into is_descendant
    using p_new_parent_id, old_path;

    if is_descendant then
      raise exception 'Cannot move node into its own subtree';
    end if;

    execute format(
      'select path, slug_path, sort_path from %s where id = $1',
      p_table
    ) into new_parent_path, new_parent_slug_path, new_parent_sort_path
    using p_new_parent_id;
    if new_parent_path is null then
      raise exception 'Parent node % does not exist', p_new_parent_id using errcode = 'BL026';
    end if;

    new_path := new_parent_path || id_label::ltree;
    new_slug_path := case
      when new_parent_slug_path is null or new_parent_slug_path = '' then node_slug
      else new_parent_slug_path || '/' || node_slug
    end;
    new_sort_path := new_parent_sort_path || '/' || final_order_index;
  else
    new_path := id_label::ltree;
    new_slug_path := node_slug;
    new_sort_path := final_order_index;
  end if;

  execute format(
    'update %s set
      parent_id = $1, path = $2, slug_path = $3, order_index = $4, sort_path = $5,
      updated_by = $6, updated_at = now()
    where id = $7',
    p_table
  ) using p_new_parent_id, new_path, new_slug_path, final_order_index, new_sort_path, user_id, p_node_id;

  -- Rebuild slug_path for the entire subtree by walking top-down: each node's
  -- new slug_path is its parent's new slug_path + '/' + its own slug. `path`
  -- (the id-based ltree) supplies the descendant set via GIST index; the
  -- recursive CTE then materializes the hierarchy in order so a child reads
  -- its parent's already-recomputed slug_path within the same statement.
  execute format(
    'with recursive walk as (
       select id, slug_path from %1$s where id = $7
       union all
       select c.id,
              case when w.slug_path = '''' or w.slug_path is null
                   then c.slug
                   else w.slug_path || ''/'' || c.slug
              end
       from walk w join %1$s c on c.parent_id = w.id
     )
     update %1$s dt
     set slug_path = walk.slug_path,
         path = $1 || subpath(dt.path, nlevel($2)),
         sort_path = $5 || substring(dt.sort_path from length($6) + 1),
         updated_at = now()
     from walk
     where dt.path <@ $2 and dt.id != $7 and dt.id = walk.id',
    p_table
  ) using new_path, old_path, new_slug_path, final_order_index, new_sort_path, old_sort_path, p_node_id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.reorder_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_new_order_index text,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  old_sort_path text collate "C";
  new_sort_path text collate "C";
  parent_sort_path text collate "C";
  parent_id uuid;
  node_path ltree;
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_permission(p_permission);

  perform app_private.lock_tree(p_table);
  execute format(
    'select dt.sort_path, p.sort_path, dt.path, dt.parent_id
     from %1$s dt left join %1$s p on p.id = dt.parent_id
     where dt.id = $1',
    p_table
  ) into strict old_sort_path, parent_sort_path, node_path, parent_id
  using p_node_id;
  p_new_order_index := app_private.place_tree_order_key(p_table, parent_id, p_new_order_index, p_node_id);

  if parent_sort_path is not null then
    new_sort_path := parent_sort_path || '/' || p_new_order_index;
  else
    new_sort_path := p_new_order_index;
  end if;

  execute format(
    'update %s set order_index = $1, sort_path = $2, updated_by = $3, updated_at = now()
     where id = $4',
    p_table
  ) using p_new_order_index, new_sort_path, user_id, p_node_id;

  execute format(
    'update %s set
      sort_path = $1 || substring(sort_path from length($2) + 1),
      updated_at = now()
    where path <@ $3 and id != $4',
    p_table
  ) using new_sort_path, old_sort_path, node_path, p_node_id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.rename_tree_node_slug_impl(
  p_table regclass,
  p_node_id uuid,
  p_new_slug text,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  node_path ltree;
  parent_slug_path text;
  new_slug_path text;
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_permission(p_permission);

  perform app_private.lock_tree(p_table);
  execute format(
    'select dt.path, p.slug_path
     from %1$s dt left join %1$s p on p.id = dt.parent_id
     where dt.id = $1',
    p_table
  ) into strict node_path, parent_slug_path
  using p_node_id;

  new_slug_path := case
    when parent_slug_path is null or parent_slug_path = '' then p_new_slug
    else parent_slug_path || '/' || p_new_slug
  end;

  execute format(
    'update %s set slug = $1, slug_path = $2, updated_by = $3, updated_at = now()
     where id = $4',
    p_table
  ) using p_new_slug, new_slug_path, user_id, p_node_id;

  -- Cascade the new slug_path to descendants. Same top-down walk as move:
  -- `path <@` gives the descendant set; the recursive CTE rebuilds each
  -- node's slug_path from its parent's freshly-rewritten value.
  execute format(
    'with recursive walk as (
       select id, slug_path from %1$s where id = $3
       union all
       select c.id,
              case when w.slug_path = '''' or w.slug_path is null
                   then c.slug
                   else w.slug_path || ''/'' || c.slug
              end
       from walk w join %1$s c on c.parent_id = w.id
     )
     update %1$s dt set slug_path = walk.slug_path, updated_at = now()
     from walk
     where dt.path <@ $1 and dt.id != $3 and dt.id = walk.id',
    p_table
  ) using node_path, new_slug_path, p_node_id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.delete_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  deleted_id uuid;
begin
  perform app_private.assert_permission(p_permission);

  perform app_private.lock_tree(p_table);
  execute format('delete from %s where id = $1 returning id', p_table)
  into deleted_id using p_node_id;
  return deleted_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

create or replace function app_private.update_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_name text,
  p_slug text,
  p_icon text
) returns uuid as $$
declare
  current_slug text;
begin
  perform app_private.assert_content_write();

  execute format('select slug from %s where id = $1', p_table)
    into strict current_slug using p_node_id;

  if p_slug is not null and current_slug is not null and p_slug is distinct from current_slug then
    if p_table = 'app_public.document_tree'::regclass then
      perform app_private.rename_document_node_slug_impl(p_node_id, p_slug);
    else
      perform app_private.rename_tree_node_slug_impl(p_table, p_node_id, p_slug);
    end if;
  end if;

  execute format(
    'update %s set name = coalesce($1, name), icon = $2, updated_by = $3, updated_at = now()
     where id = $4 and (name, icon) is distinct from (coalesce($1, name), $2)',
    p_table
  ) using p_name, p_icon, current_setting('jwt.claims.user_id', true), p_node_id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.duplicate_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_order_index text
) returns uuid as $$
declare
  is_document_tree boolean := p_table = 'app_public.document_tree'::regclass;
  src_parent_id uuid;
  src_slug text;
  src_name text;
  src_icon text;
  src_document_id uuid;
  src_node_type text;
  src_type text;
  src_variant_id uuid;
  new_document_id uuid := uuidv7();
  new_id uuid;
  new_name text;
  slug_prefix text;
  slug_base text;
  candidate text;
  suffix int := 1;
  taken boolean;
begin
  perform app_private.assert_content_write();

  perform app_private.lock_tree(p_table);
  execute format(
    'select parent_id, slug, name, icon, document_id, node_type::text from %s where id = $1',
    p_table
  ) into strict src_parent_id, src_slug, src_name, src_icon, src_document_id, src_node_type
  using p_node_id;

  if src_document_id is null then
    raise exception 'Only documents can be duplicated, not folders';
  end if;

  if is_document_tree then
    select type into src_type from app_public.document_tree where id = p_node_id;
    slug_prefix := app_private.compose_document_slug_prefix(src_parent_id);
  else
    execute format('select slug_path from %s where id = $1', p_table)
      into slug_prefix using src_parent_id;
    slug_prefix := coalesce(slug_prefix, '');
  end if;

  slug_base := coalesce(nullif(src_slug, ''), 'home') || '-copy';
  candidate := slug_base;
  loop
    execute format('select exists(select 1 from %s where slug_path = $1)', p_table)
      into taken
      using case when slug_prefix = '' then candidate else slug_prefix || '/' || candidate end;
    exit when not taken;
    suffix := suffix + 1;
    candidate := slug_base || '-' || suffix;
  end loop;

  new_name := case when src_name = '' then '' else src_name || ' (copy)' end;
  src_variant_id := app_private.baseline_variant_id(src_document_id);

  perform app_public.create_document_from_template(new_document_id, src_document_id);

  if is_document_tree then
    new_id := app_private.add_document_node_impl(
      src_parent_id, candidate, 'document', new_document_id, p_order_index, new_name, src_type, src_icon
    );
  else
    new_id := app_private.add_tree_node_impl(
      p_table, src_parent_id, candidate, new_document_id, p_order_index, src_node_type, new_name,
      p_icon => src_icon
    );
  end if;

  -- After the tree insert so the content_hash change queues publish_content for the new node.
  update app_public.document_variant nv
  set content_hash = ov.content_hash
  from app_public.document_variant ov
  where nv.id = new_document_id and ov.id = src_variant_id;

  return new_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.add_tree_node_impl(regclass, uuid, text, uuid, text, text, text, text, app_public.permission, text) to ":DB_ROLE_USER";
grant execute on function app_private.add_tree_node_with_id_impl(regclass, uuid, uuid, text, uuid, text, text, text, text, app_public.permission, text) to ":DB_ROLE_USER";
grant execute on function app_private.move_tree_node_impl(regclass, uuid, uuid, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.reorder_tree_node_impl(regclass, uuid, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.rename_tree_node_slug_impl(regclass, uuid, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.delete_tree_node_impl(regclass, uuid, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.update_tree_node_impl(regclass, uuid, text, text, text) to ":DB_ROLE_USER";
grant execute on function app_private.duplicate_tree_node_impl(regclass, uuid, text) to ":DB_ROLE_USER";
grant execute on function app_private.slugify(text) to ":DB_ROLE_USER";
--! EndIncluded functions/tree-helpers.sql
--! Included functions/graphql-subscription.sql
-- TG_ARGV: [0] event ('create'|'update'|'delete'), [1] topic template,
-- [2] optional column whose value replaces '$1' in the template.
-- The payload is only {event, id}; the subscription plan re-reads the row, so
-- NOTIFY stays under its 8KB limit.

create or replace function app_private.tg__graphql_subscription()
returns trigger language plpgsql as $$
declare
  v_process_new bool := TG_OP = 'INSERT' or TG_OP = 'UPDATE';
  v_process_old bool := TG_OP = 'UPDATE' or TG_OP = 'DELETE';
  v_event text := TG_ARGV[0];
  v_topic_template text := TG_ARGV[1];
  v_attribute text := case when TG_NARGS > 2 then TG_ARGV[2] else null end;
  v_record record;
  v_sub text;
  v_topic text;
  v_last_topic text;
begin
  for i in 0..1 loop
    if i = 0 and v_process_new then v_record := new;
    elsif i = 1 and v_process_old then v_record := old;
    else continue;
    end if;

    if v_attribute is not null then
      execute 'select ($1).' || quote_ident(v_attribute)
        using v_record into v_sub;
    end if;
    v_topic := case
      when v_sub is not null then replace(v_topic_template, '$1', v_sub)
      else v_topic_template
    end;

    -- Skip the duplicate notify when an UPDATE touches the same topic in both
    -- old and new (typical for non-scoped channels).
    if v_topic is distinct from v_last_topic then
      v_last_topic := v_topic;
      perform pg_notify(v_topic, json_build_object(
        'event', v_event,
        'id', v_record.id
      )::text);
    end if;
  end loop;
  return v_record;
end;
$$;


-- Statement-level: one statement often rewrites a node and its whole subtree
-- (move, re-slug, reorder), and one event per row floods every editor.
create or replace function app_private.tg__graphql_tree_update()
returns trigger language plpgsql as $$
declare
  v_roots jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'event', case when exists (select 1 from new_rows c where c.parent_id = n.id) then 'subtree' else 'update' end,
    'id', n.id
  )), '[]')
  into v_roots
  from new_rows n
  where not exists (select 1 from new_rows p where p.id = n.parent_id);

  if jsonb_array_length(v_roots) > 50 then
    perform pg_notify(TG_ARGV[0], json_build_object('event', 'refresh', 'id', null)::text);
  else
    perform pg_notify(TG_ARGV[0], r::text) from jsonb_array_elements(v_roots) r;
  end if;
  return null;
end;
$$;

comment on function app_private.tg__graphql_tree_update() is 'Announces a tree statement once per changed subtree: `update` for a single row, `subtree` for a node rewritten with its descendants (clients refetch that subtree), `refresh` when more than 50 subtrees changed.';


-- Statement-level: a cascade runs one delete statement per deleted parent, and
-- only the top of the deleted branch still has a live parent (or none).
create or replace function app_private.tg__graphql_tree_delete()
returns trigger language plpgsql as $$
declare
  v_id uuid;
begin
  for v_id in execute format(
    'select o.id from old_rows o
     where o.parent_id is null
        or exists (select 1 from %I.%I t where t.id = o.parent_id)',
    TG_TABLE_SCHEMA, TG_TABLE_NAME
  ) loop
    perform pg_notify(TG_ARGV[0], json_build_object('event', 'delete', 'id', v_id)::text);
  end loop;
  return null;
end;
$$;

comment on function app_private.tg__graphql_tree_delete() is 'Announces a tree delete once per deleted branch: only the top-most deleted row gets a `delete` event, and clients drop its descendants with it.';


create or replace function app_private.tg__graphql_tree_insert()
returns trigger language plpgsql as $$
begin
  if current_setting('app.tree_events_deferred', true) = 'on' then
    return null;
  end if;
  perform pg_notify(TG_ARGV[0], json_build_object('event', 'create', 'id', new.id)::text);
  return null;
end;
$$;

comment on function app_private.tg__graphql_tree_insert() is 'Announces an inserted tree row as `create`, unless the transaction deferred tree events to announce a whole branch at once.';


create or replace function app_private.tg__date_at_commit() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  execute format('update %I.%I set %I = clock_timestamp() where id = $1', tg_table_schema, tg_table_name, tg_argv[0])
    using new.id;
  return null;
end;
$$;

comment on function app_private.tg__date_at_commit() is 'For a deferred constraint trigger: sets the row''s column `TG_ARGV[0]` to the end of its transaction, when the change goes live. A replay by time would miss a change dated earlier in a long transaction.';
--! EndIncluded functions/graphql-subscription.sql

create type app_public.document_tree_node_type as enum ('folder', 'document');

create table app_public.document_tree (
  id          uuid primary key not null default uuidv7(),
  parent_id   uuid references app_public.document_tree(id) on delete cascade,
  document_id uuid references app_public.document(id) on delete set null,
  path        ltree not null,
  slug        text,
  slug_path   text,
  order_index text collate "C" not null default 'a0',
  sort_path   text collate "C" not null default 'a0',
  name        text not null default '',
  type        text,
  node_type   app_public.document_tree_node_type not null default 'document',
  icon        text,
  created_by  text references app_auth."user"(id) on delete set null,
  updated_by  text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  search_text tsvector generated always as (
    setweight(app_private.search_vector(name), 'A') ||
    setweight(app_private.search_vector(replace(slug_path, '/', ' ')), 'B')
  ) stored,

  constraint document_tree_slug_format check (slug is null or slug = '' or slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'),
  constraint document_tree_root_document check (slug <> '' or parent_id is null),
  constraint document_tree_shape_check check (
    (node_type = 'folder' and document_id is null and type is null and slug_path is null and slug is null) or
    (node_type = 'document' and document_id is not null and slug_path is not null and slug is not null)
  )
);

comment on table app_public.document_tree is E'@interface mode:single type:node_type\n@type folder name:DocumentFolder\n@type document name:PageNode attributes:document_id slug_path\nA hierarchical page tree for organizing the site structure.';
comment on column app_public.document_tree.id is 'Unique identifier for the tree node.';
comment on column app_public.document_tree.parent_id is 'Reference to the parent node. Null for root-level nodes.';
comment on column app_public.document_tree.document_id is 'Reference to the associated document. Required for document nodes, null for folders.';
comment on column app_public.document_tree.path is E'@behavior -insert -update\nHierarchical path identifier for tree traversal.';
comment on column app_public.document_tree.slug is 'URL-friendly identifier, unique among siblings (e.g. `about-us`, `landing.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). An empty string marks the root document (homepage), only allowed at the root and never with children.';
comment on column app_public.document_tree.slug_path is E'@behavior -insert -update\nSlug path for URL resolution (e.g. `products/about-us`). URL-form text — `/`-separated. Null for folder nodes.';
comment on column app_public.document_tree.order_index is 'Fractional index string for sibling ordering, computed client-side.';
comment on column app_public.document_tree.sort_path is E'@behavior -insert -update\nSort key for stable tree ordering.';
comment on column app_public.document_tree.name is 'Display name of the document. Empty string when unset; UI falls back to the slug.';
comment on column app_public.document_tree.icon is 'Optional icon key from the editor icon registry. Null uses the document type default.';
comment on column app_public.document_tree.search_text is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nSearch vector over the node name and slug path. Server-side only.';
comment on column app_public.document_tree.type is 'Document type identifier from the workspace document-type registry. Null for folder nodes and when no registry is configured.';
comment on column app_public.document_tree.node_type is 'Node type discriminator: `folder` or `document`. Folders are URL-transparent grouping nodes; documents carry a `documentId` and a `slugPath`.';
comment on column app_public.document_tree.created_by is 'User who created this node.';
comment on column app_public.document_tree.updated_by is 'User who last modified this node.';

create index document_tree_path_gist_idx on app_public.document_tree using gist (path);

create index document_tree_parent_id_idx on app_public.document_tree(parent_id);
create unique index document_tree_document_id_unique on app_public.document_tree (document_id);
create index document_tree_parent_order_idx on app_public.document_tree(parent_id, order_index);
create index document_tree_sort_path_idx on app_public.document_tree(sort_path);
create index document_tree_search_text_gin_idx
  on app_public.document_tree using gin (search_text);

create unique index document_tree_document_slug_unique_per_parent
  on app_public.document_tree (parent_id, slug)
  nulls not distinct
  where slug is not null;

create unique index document_tree_slug_path_unique
  on app_public.document_tree (slug_path)
  where slug_path is not null;

create unique index document_tree_folder_name_unique_per_parent
  on app_public.document_tree (parent_id, lower(name))
  nulls not distinct
  where node_type = 'folder';

--! Included functions/document-tree-guards.sql
create or replace function app_private.enforce_document_tree_parent_shape() returns trigger as $$
declare
  parent_node_type text;
  parent_slug text;
begin
  if new.parent_id is not null and (
    tg_op = 'INSERT'
    or new.parent_id is distinct from old.parent_id
    or new.node_type is distinct from old.node_type
  ) then
    select node_type, slug into parent_node_type, parent_slug
    from app_public.document_tree where id = new.parent_id;

    if new.node_type = 'folder' and parent_node_type is distinct from 'folder' then
      raise exception 'Folders can only live inside folders or at the root';
    end if;

    if parent_slug = '' then
      raise exception 'The homepage cannot contain other nodes' using errcode = 'BL010';
    end if;
  end if;

  if new.slug = '' and tg_op = 'UPDATE' and exists (
    select 1 from app_public.document_tree where parent_id = new.id
  ) then
    raise exception 'The homepage cannot contain other nodes' using errcode = 'BL010';
  end if;

  if new.slug = '' and (tg_op = 'INSERT' or old.slug is distinct from '') and exists (
    select 1 from app_public.document_tree where slug_path = '' and id <> new.id
  ) then
    raise exception 'The site has a homepage already' using errcode = 'BL025';
  end if;
  return new;
end;
$$ language plpgsql;
--! EndIncluded functions/document-tree-guards.sql

create trigger enforce_document_tree_parent_shape
  before insert or update of parent_id, node_type, slug on app_public.document_tree
  for each row execute function app_private.enforce_document_tree_parent_shape();

alter table app_public.document_tree enable row level security;

-- NOTE: `document_tree_select` is created in 12-published-tree.sql; its policy
-- references `published_tree`, which doesn't exist yet at this point.
grant select on app_public.document_tree to ":DB_ROLE_USER";

--! Included functions/document-tree-helpers.sql
create or replace function app_private.compose_document_slug_prefix(
  p_parent_id uuid
) returns text as $$
declare
  prefix text;
begin
  if p_parent_id is null then
    return '';
  end if;

  with recursive anc as (
    select id, parent_id, slug, node_type, 1 as depth
    from app_public.document_tree
    where id = p_parent_id
    union all
    select p.id, p.parent_id, p.slug, p.node_type, anc.depth + 1
    from app_public.document_tree p
    inner join anc on p.id = anc.parent_id
  )
  select coalesce(
    string_agg(slug, '/' order by depth desc)
      filter (where node_type = 'document'),
    ''
  )
  into prefix
  from anc;

  return prefix;
end;
$$ language plpgsql stable;

grant execute on function app_private.compose_document_slug_prefix(uuid) to ":DB_ROLE_USER";


create or replace function app_private.compose_document_slug_path(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.document_tree_node_type
) returns text as $$
declare
  prefix text;
begin
  if p_node_type = 'folder' then
    return null;
  end if;

  prefix := app_private.compose_document_slug_prefix(p_parent_id);

  if prefix = '' then
    return p_slug;
  end if;

  return prefix || '/' || p_slug;
end;
$$ language plpgsql stable;

grant execute on function app_private.compose_document_slug_path(uuid, text, app_public.document_tree_node_type) to ":DB_ROLE_USER";


create or replace function app_private.add_document_node_impl(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.document_tree_node_type default 'document',
  p_document_id uuid default null,
  p_order_index text default null,
  p_name text default '',
  p_type text default null,
  p_icon text default null
) returns uuid as $$
begin
  return app_private.add_document_node_with_id_impl(
    uuidv7(), p_parent_id, p_slug, p_node_type, p_document_id, p_order_index, p_name, p_type, p_icon
  );
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.add_document_node_impl(uuid, text, app_public.document_tree_node_type, uuid, text, text, text, text) to ":DB_ROLE_USER";


create or replace function app_private.add_document_node_with_id_impl(
  p_id uuid,
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.document_tree_node_type,
  p_document_id uuid,
  p_order_index text,
  p_name text,
  p_type text,
  p_icon text default null
) returns uuid as $$
declare
  id_label text := replace(p_id::text, '-', '_');
  parent_path ltree;
  parent_sort_path text collate "C";
  new_path ltree;
  new_slug_path text;
  new_sort_path text collate "C";
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_content_write();

  perform app_private.lock_tree('app_public.document_tree', p_shared => true);
  p_order_index := app_private.place_tree_order_key('app_public.document_tree', p_parent_id, p_order_index);
  if p_parent_id is not null then
    select path, sort_path
    into parent_path, parent_sort_path
    from app_public.document_tree where id = p_parent_id;
    if not found then
      raise exception 'Parent node % does not exist', p_parent_id using errcode = 'BL026';
    end if;

    new_path := parent_path || id_label::ltree;
    new_sort_path := parent_sort_path || '/' || p_order_index;
  else
    new_path := id_label::ltree;
    new_sort_path := p_order_index;
  end if;

  new_slug_path := app_private.compose_document_slug_path(p_parent_id, p_slug, p_node_type);

  insert into app_public.document_tree
    (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path, name, type, node_type, icon, created_by, updated_by)
  values
    (p_id, p_parent_id, p_document_id, new_path, p_slug, new_slug_path, p_order_index, new_sort_path, p_name, p_type, p_node_type, p_icon, user_id, user_id)
  on conflict (id) do nothing;

  return p_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.add_document_node_with_id_impl(uuid, uuid, text, app_public.document_tree_node_type, uuid, text, text, text, text) to ":DB_ROLE_USER";


create or replace function app_private.move_document_node_impl(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns uuid as $$
declare
  old_path ltree;
  new_parent_path ltree;
  new_parent_sort_path text collate "C";
  new_parent_prefix text;
  new_path ltree;
  new_sort_path text collate "C";
  final_order_index text collate "C";
  id_label text := replace(p_node_id::text, '-', '_');
  user_id text := current_setting('jwt.claims.user_id', true);
  is_descendant boolean;
begin
  perform app_private.assert_content_write();

  perform app_private.lock_tree('app_public.document_tree');
  select path, order_index
  into strict old_path, final_order_index
  from app_public.document_tree where id = p_node_id;

  final_order_index := app_private.place_tree_order_key(
    'app_public.document_tree', p_new_parent_id, coalesce(p_new_order_index, final_order_index), p_node_id
  );

  if p_new_parent_id is not null then
    select exists(
      select 1 from app_public.document_tree
      where id = p_new_parent_id and path <@ old_path
    ) into is_descendant;

    if is_descendant then
      raise exception 'Cannot move node into its own subtree';
    end if;

    select path, sort_path
    into new_parent_path, new_parent_sort_path
    from app_public.document_tree where id = p_new_parent_id;
    if not found then
      raise exception 'Parent node % does not exist', p_new_parent_id using errcode = 'BL026';
    end if;

    new_path := new_parent_path || id_label::ltree;
    new_sort_path := new_parent_sort_path || '/' || final_order_index;
  else
    new_path := id_label::ltree;
    new_sort_path := final_order_index;
  end if;

  new_parent_prefix := app_private.compose_document_slug_prefix(p_new_parent_id);

  with recursive subtree as (
    select
      dt.id,
      dt.node_type,
      new_path as np,
      new_sort_path as nsp,
      case
        when dt.node_type = 'folder' then new_parent_prefix
        when new_parent_prefix = '' then dt.slug
        else new_parent_prefix || '/' || dt.slug
      end as accum
    from app_public.document_tree dt
    where dt.id = p_node_id

    union all

    select
      c.id,
      c.node_type,
      s.np || replace(c.id::text, '-', '_')::ltree,
      s.nsp || '/' || c.order_index,
      case
        when c.node_type = 'folder' then s.accum
        when s.accum = '' then c.slug
        else s.accum || '/' || c.slug
      end
    from app_public.document_tree c
    inner join subtree s on c.parent_id = s.id
  )
  update app_public.document_tree dt
  set parent_id = case when dt.id = p_node_id then p_new_parent_id else dt.parent_id end,
      order_index = case when dt.id = p_node_id then final_order_index else dt.order_index end,
      path = s.np,
      sort_path = s.nsp,
      slug_path = case when s.node_type = 'folder' then null else s.accum end,
      updated_by = user_id,
      updated_at = now()
  from subtree s
  where dt.id = s.id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.move_document_node_impl(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_private.rename_document_node_slug_impl(
  p_node_id uuid,
  p_new_slug text
) returns uuid as $$
declare
  node_parent_id uuid;
  node_node_type text;
  parent_prefix text;
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_content_write();

  perform app_private.lock_tree('app_public.document_tree');
  select parent_id, node_type
  into strict node_parent_id, node_node_type
  from app_public.document_tree where id = p_node_id;

  if node_node_type = 'folder' then
    raise exception 'Folders do not have a slug to rename';
  end if;

  parent_prefix := app_private.compose_document_slug_prefix(node_parent_id);

  with recursive subtree as (
    select
      dt.id,
      dt.node_type,
      case
        when parent_prefix = '' then p_new_slug
        else parent_prefix || '/' || p_new_slug
      end as accum
    from app_public.document_tree dt
    where dt.id = p_node_id

    union all

    select
      c.id,
      c.node_type,
      case
        when c.node_type = 'folder' then s.accum
        when s.accum = '' then c.slug
        else s.accum || '/' || c.slug
      end
    from app_public.document_tree c
    inner join subtree s on c.parent_id = s.id
  )
  update app_public.document_tree dt
  set slug = case when dt.id = p_node_id then p_new_slug else dt.slug end,
      slug_path = case when s.node_type = 'folder' then null else s.accum end,
      updated_by = user_id,
      updated_at = now()
  from subtree s
  where dt.id = s.id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.rename_document_node_slug_impl(uuid, text) to ":DB_ROLE_USER";
--! EndIncluded functions/document-tree-helpers.sql
--! Included functions/document-tree.sql
create or replace function app_public.add_tree_node(
  p_parent_id uuid,
  p_slug text,
  p_document_id uuid default null,
  p_order_index text default null,
  p_name text default '',
  p_type text default null,
  p_node_type app_public.document_tree_node_type default 'document'
) returns app_public.document_tree as $$
declare
  new_id uuid;
  result app_public.document_tree;
begin
  new_id := app_private.add_document_node_impl(
    p_parent_id, p_slug, p_node_type, p_document_id, p_order_index, p_name, p_type
  );
  select * into result from app_public.document_tree where id = new_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.add_tree_node(uuid, text, uuid, text, text, text, app_public.document_tree_node_type) is 'Creates a new tree node under the given parent. Pass `null` as parent to create a root-level node. `pNodeType` must be `document` (default) or `folder`. Folders are URL-transparent and do not contribute to descendant `slugPath`s.';

grant execute on function app_public.add_tree_node(uuid, text, uuid, text, text, text, app_public.document_tree_node_type) to ":DB_ROLE_USER";

create or replace function app_public.create_page_with_document(
  p_document_id uuid,
  p_slug text,
  p_name text,
  p_order_index text,
  p_parent_id uuid default null,
  p_data bytea default null,
  p_type text default null,
  p_template_id uuid default null
) returns app_public.document_tree as $$
declare
  v_type text := p_type;
begin
  if p_template_id is not null then
    v_type := (app_public.create_document_from_template(p_document_id, p_template_id)).type;
  elsif p_data is null then
    raise exception 'pData is required without pTemplateId' using errcode = 'null_value_not_allowed';
  else
    perform app_public.create_document_with_content(p_document_id, p_data);
  end if;
  return app_public.add_tree_node(
    p_parent_id, p_slug, p_document_id, p_order_index, p_name, v_type
  );
end;
$$ language plpgsql volatile;

comment on function app_public.create_page_with_document(uuid, text, text, text, uuid, bytea, text, uuid) is 'Creates a page document, its baseline variant and its tree node in one transaction, so a failed insert (such as a slug conflict) leaves nothing behind. Seeds from `pTemplateId` when given, taking the template''s page type; otherwise from `pData` with `pType`.';

grant execute on function app_public.create_page_with_document(uuid, text, text, text, uuid, bytea, text, uuid) to ":DB_ROLE_USER";


create or replace function app_public.move_tree_node(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.move_document_node_impl(
    p_node_id, p_new_parent_id, p_new_order_index
  );
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_tree_node(uuid, uuid, text) is 'Moves a page node to a new parent (or to root level if `null`). Updates `path`, `sortPath`, and `slugPath` for the node and all its descendants. Optionally sets a new order index. Raises an error if the move would create a cycle.';

grant execute on function app_public.move_tree_node(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.reorder_tree_node(
  p_node_id uuid,
  p_new_order_index text
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.reorder_tree_node_impl(
    'app_public.document_tree', p_node_id, p_new_order_index
  );
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.reorder_tree_node(uuid, text) is 'Updates the order index of a page node to change its position among siblings.';

grant execute on function app_public.reorder_tree_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_tree_node_slug(
  p_node_id uuid,
  p_new_slug text
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.rename_document_node_slug_impl(p_node_id, p_new_slug);
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.rename_tree_node_slug(uuid, text) is 'Renames the slug of a page node. Updates the `slugPath` for the node and all its descendants.';

grant execute on function app_public.rename_tree_node_slug(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_tree_node_name(
  p_node_id uuid,
  p_new_name text
) returns app_public.document_tree as $$
declare
  user_id text := current_setting('jwt.claims.user_id', true);
  result app_public.document_tree;
begin
  perform app_private.assert_content_write();

  update app_public.document_tree
  set name = p_new_name, updated_by = user_id, updated_at = now()
  where id = p_node_id;

  select * into result from app_public.document_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile strict security definer set search_path = pg_catalog, public;

comment on function app_public.rename_tree_node_name(uuid, text) is 'Updates the display name of a tree node (folder or document) without affecting its slug.';

grant execute on function app_public.rename_tree_node_name(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.update_tree_node(
  p_node_id uuid,
  p_name text default null,
  p_slug text default null,
  p_icon text default null
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.update_tree_node_impl('app_public.document_tree', p_node_id, p_name, p_slug, p_icon);
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.update_tree_node(uuid, text, text, text) is 'Updates the name, slug and icon of a page tree node in one step. A null `pName` or `pSlug` keeps the current value; folders never take a slug. A null `pIcon` resets to the default icon.';

grant execute on function app_public.update_tree_node(uuid, text, text, text) to ":DB_ROLE_USER";


create or replace function app_public.duplicate_tree_node(
  p_node_id uuid,
  p_order_index text
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.duplicate_tree_node_impl('app_public.document_tree', p_node_id, p_order_index);
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.duplicate_tree_node(uuid, text) is 'Copies a page and the draft of its baseline variant to a new sibling at `pOrderIndex`. The copy gets the name suffix `(copy)` and a free slug derived as `<slug>-copy`, `<slug>-copy-2` and so on. Folders cannot be duplicated.';

grant execute on function app_public.duplicate_tree_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.delete_tree_node(
  p_node_id uuid
) returns uuid as $$
  select app_private.delete_tree_node_impl('app_public.document_tree', p_node_id)
$$ language sql volatile strict;

comment on function app_public.delete_tree_node(uuid) is 'Deletes a page node. All descendant nodes are removed via cascade.';

grant execute on function app_public.delete_tree_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.tree_children(
  p_parent_id uuid default null
) returns setof app_public.document_tree
stable parallel safe rows 10
begin atomic
  select * from app_public.document_tree dt
  where (p_parent_id is null and dt.parent_id is null)
     or dt.parent_id = p_parent_id
  order by dt.order_index, dt.id;
end;

comment on function app_public.tree_children(uuid) is 'Returns the direct children of a page node, ordered by `orderIndex`. Pass `null` to get root-level nodes.';

grant execute on function app_public.tree_children(uuid) to ":DB_ROLE_USER";


create or replace function app_public.document_link_targets(
  p_ids uuid[]
) returns setof app_public.document_tree
stable strict parallel safe rows 10
language plpgsql as $$
begin
  if coalesce(array_length(p_ids, 1), 0) > 100 then
    raise exception 'document_link_targets takes at most 100 ids, got %',
      array_length(p_ids, 1)
      using errcode = 'BL004';
  end if;
  return query
    select dt.*
    from app_public.document_tree dt
    where dt.id = any(p_ids) and dt.node_type = 'document';
end;
$$;

comment on function app_public.document_link_targets(uuid[]) is 'Resolves page row ids to the tree rows a stored link points at, in one round trip. Folder, unknown and unreadable rows are absent, so the result may be shorter than the input; map results back by `rowId`. Rejects more than 100 ids.';

grant execute on function app_public.document_link_targets(uuid[]) to ":DB_ROLE_USER";


create or replace function app_public.fetch_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.document_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.document_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.document_tree dt
    where
      case
        when root_path is null then true
        else dt.path <@ root_path
      end
      and case
        when p_max_depth is null then true
        when root_path is null then nlevel(dt.path) <= p_max_depth
        else nlevel(dt.path) - root_depth <= p_max_depth
      end
    order by dt.sort_path, dt.id;
end;
$$ language plpgsql stable parallel safe rows 100;

comment on function app_public.fetch_subtree(uuid, int) is 'Returns all page nodes in a subtree as a flat list, ordered for depth-first traversal. Pass `null` as root to get the entire tree. Use `pMaxDepth` to limit traversal depth.';

grant execute on function app_public.fetch_subtree(uuid, int) to ":DB_ROLE_USER";


create or replace function app_public.resolve_tree_path(
  p_url_path text
) returns app_public.document_tree
stable parallel safe strict
begin atomic
  select dt.*
  from app_public.document_tree dt
  where dt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_tree_path(text) is 'Resolves a URL path (e.g. `/products/widgets`) to a page node. Leading and trailing slashes are stripped; the remainder matches `slugPath` verbatim (URL-form text).';

grant execute on function app_public.resolve_tree_path(text) to ":DB_ROLE_USER";


create or replace function app_public.document_tree_default_variant(
  p_row app_public.document_tree
) returns app_public.document_variant
language sql stable as $$
  select * from app_public.resolve_default_variant(p_row.document_id)
  where p_row.document_id is not null;
$$;

comment on function app_public.document_tree_default_variant(app_public.document_tree) is 'The active variant for this page right now, falling back to the baseline if nothing is currently published. Null for folder rows.';

grant execute on function app_public.document_tree_default_variant(app_public.document_tree) to ":DB_ROLE_USER";
--! EndIncluded functions/document-tree.sql
--! Included functions/document-orphan.sql
create or replace function app_private.mark_document_orphan_on_tree_delete()
returns trigger security definer set search_path = pg_catalog, public language plpgsql as $$
begin
  if OLD.document_id is null then
    return OLD;
  end if;

  -- Still referenced by a live row in any of the three trees? Then not orphaned.
  -- On a recursive parent_id cascade this fires once per removed node; the
  -- deleted_at-is-null guard keeps repeated fires idempotent. Deliberately does
  -- NOT read current_user_id, so system / cascade sessions still mark correctly.
  if exists (select 1 from app_private.content_tree_node where document_id = OLD.document_id) then
    return OLD;
  end if;

  update app_public.document
  set deleted_at = now(), updated_at = now()
  where id = OLD.document_id and deleted_at is null;

  return OLD;
end;
$$;

create or replace function app_private.clear_document_orphan_on_tree_link()
returns trigger security definer set search_path = pg_catalog, public language plpgsql as $$
begin
  if NEW.document_id is not null then
    update app_public.document
    set deleted_at = null, updated_at = now()
    where id = NEW.document_id and deleted_at is not null;
  end if;
  return NEW;
end;
$$;
--! EndIncluded functions/document-orphan.sql

create trigger _500_mark_document_orphan
  after delete on app_public.document_tree
  for each row execute function app_private.mark_document_orphan_on_tree_delete();
create trigger _500_clear_document_orphan
  after insert on app_public.document_tree
  for each row execute function app_private.clear_document_orphan_on_tree_link();

create trigger _900_graphql_insert
  after insert on app_public.document_tree
  for each row execute function app_private.tg__graphql_tree_insert('document_tree:all');
create trigger _900_graphql_update
  after update on app_public.document_tree
  referencing new table as new_rows
  for each statement execute function app_private.tg__graphql_tree_update('document_tree:all');
create trigger _900_graphql_delete
  after delete on app_public.document_tree
  referencing old table as old_rows
  for each statement execute function app_private.tg__graphql_tree_delete('document_tree:all');

--! split: 07-symbol-tree.sql
create type app_public.symbol_tree_node_type as enum ('folder', 'symbol');

create table app_public.symbol_tree (
  id          uuid primary key not null default uuidv7(),
  parent_id   uuid references app_public.symbol_tree(id) on delete cascade,
  document_id uuid references app_public.document(id) on delete set null,
  path        ltree not null,
  slug        text not null,
  slug_path   text not null,
  order_index text collate "C" not null default 'a0',
  sort_path   text collate "C" not null default 'a0',
  name        text not null default '',
  node_type   app_public.symbol_tree_node_type not null default 'folder',
  icon        text,
  created_by  text references app_auth."user"(id) on delete set null,
  updated_by  text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  search_text tsvector generated always as (
    setweight(app_private.search_vector(name), 'A') ||
    setweight(app_private.search_vector(replace(slug_path, '/', ' ')), 'B')
  ) stored,

  constraint symbol_tree_slug_unique_per_parent unique nulls not distinct (parent_id, slug),
  constraint symbol_tree_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'),
  constraint symbol_tree_document_check check (
    (node_type = 'folder' and document_id is null) or
    (node_type = 'symbol' and document_id is not null)
  )
);

comment on table app_public.symbol_tree is E'@interface mode:single type:node_type\n@type folder name:SymbolFolder\n@type symbol name:Symbol attributes:document_id\nA hierarchical tree for organizing reusable symbols.';
comment on column app_public.symbol_tree.id is 'Unique identifier for the symbol tree node.';
comment on column app_public.symbol_tree.parent_id is 'Reference to the parent node. Null for root-level nodes.';
comment on column app_public.symbol_tree.document_id is 'Reference to the symbol document. Required for symbol nodes, null for folders.';
comment on column app_public.symbol_tree.path is E'@behavior -insert -update\nHierarchical path identifier for tree traversal.';
comment on column app_public.symbol_tree.slug is 'URL-friendly identifier, unique among siblings (e.g. `header`, `cta.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric).';
comment on column app_public.symbol_tree.slug_path is E'@behavior -insert -update\nSlug path for symbol resolution (e.g. `navigation/header`). URL-form text — `/`-separated.';
comment on column app_public.symbol_tree.order_index is 'Fractional index string for sibling ordering, computed client-side.';
comment on column app_public.symbol_tree.sort_path is E'@behavior -insert -update\nSort key for stable tree ordering.';
comment on column app_public.symbol_tree.node_type is 'Node type discriminator: `folder` or `symbol`.';
comment on column app_public.symbol_tree.name is 'Display name of the symbol or folder. Empty string when unset; UI falls back to the slug.';
comment on column app_public.symbol_tree.icon is 'Optional icon key from the editor icon registry. Null uses the default symbol or folder icon.';
comment on column app_public.symbol_tree.search_text is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nSearch vector over the node name and slug path. Server-side only.';
comment on column app_public.symbol_tree.created_by is 'User who created this node.';
comment on column app_public.symbol_tree.updated_by is 'User who last modified this node.';

create index symbol_tree_path_gist_idx on app_public.symbol_tree using gist (path);
create unique index symbol_tree_slug_path_unique on app_public.symbol_tree (slug_path);
create index symbol_tree_parent_id_idx on app_public.symbol_tree(parent_id);
create unique index symbol_tree_document_id_unique on app_public.symbol_tree (document_id);
create index symbol_tree_parent_order_idx on app_public.symbol_tree(parent_id, order_index);
create index symbol_tree_sort_path_idx on app_public.symbol_tree(sort_path);
create index symbol_tree_search_text_gin_idx
  on app_public.symbol_tree using gin (search_text);

alter table app_public.symbol_tree enable row level security;

grant select on app_public.symbol_tree to ":DB_ROLE_USER";

--! Included functions/symbol-tree-guards.sql
create or replace function app_private.enforce_symbol_tree_parent_shape() returns trigger as $$
declare
  parent_node_type text;
begin
  if new.parent_id is not null then
    select node_type into parent_node_type
    from app_public.symbol_tree where id = new.parent_id;

    if parent_node_type is distinct from 'folder' then
      raise exception 'Symbols and folders can only live inside folders or at the root';
    end if;
  end if;
  return new;
end;
$$ language plpgsql;
--! EndIncluded functions/symbol-tree-guards.sql

create trigger enforce_symbol_tree_parent_shape
  before insert or update of parent_id on app_public.symbol_tree
  for each row execute function app_private.enforce_symbol_tree_parent_shape();

--! Included functions/symbol-tree.sql
create or replace function app_public.add_symbol_node(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.symbol_tree_node_type default 'folder',
  p_document_id uuid default null,
  p_order_index text default null,
  p_name text default ''
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.add_tree_node_impl(
    'app_public.symbol_tree', p_parent_id, p_slug, p_document_id, p_order_index, p_node_type::text, p_name
  );
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.add_symbol_node(uuid, text, app_public.symbol_tree_node_type, uuid, text, text) is 'Creates a new symbol tree node (folder or symbol) under the given parent. A folder without `pSlug` takes one derived from `pName`.';

grant execute on function app_public.add_symbol_node(uuid, text, app_public.symbol_tree_node_type, uuid, text, text) to ":DB_ROLE_USER";


create or replace function app_public.create_symbol_with_document(
  p_symbol_id uuid,
  p_data bytea,
  p_name text,
  p_slug text,
  p_parent_id uuid default null,
  p_order_index text default null
) returns app_public.symbol_tree as $$
declare
  v_node app_public.symbol_tree;
begin
  perform app_private.assert_content_write();

  perform app_public.create_document_with_content(p_symbol_id, p_data);
  v_node := app_public.add_symbol_node(
    p_parent_id, p_slug, 'symbol', p_symbol_id, p_order_index, p_name
  );
  return v_node;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.create_symbol_with_document(uuid, bytea, text, text, uuid, text) is 'Creates a document, baseline variant, and symbol tree node atomically. `pOrderIndex` is the fractional sibling key; null places the symbol after the last child of its parent.';

grant execute on function app_public.create_symbol_with_document(uuid, bytea, text, text, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.move_symbol_node(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.move_tree_node_impl(
    'app_public.symbol_tree', p_node_id, p_new_parent_id, p_new_order_index
  );
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_symbol_node(uuid, uuid, text) is 'Moves a symbol tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle.';

grant execute on function app_public.move_symbol_node(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.reorder_symbol_node(
  p_node_id uuid,
  p_new_order_index text
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.reorder_tree_node_impl(
    'app_public.symbol_tree', p_node_id, p_new_order_index
  );
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.reorder_symbol_node(uuid, text) is 'Updates the order index of a symbol tree node to change its position among siblings.';

grant execute on function app_public.reorder_symbol_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_symbol_node_slug(
  p_node_id uuid,
  p_new_slug text
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.rename_tree_node_slug_impl(
    'app_public.symbol_tree', p_node_id, p_new_slug
  );
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.rename_symbol_node_slug(uuid, text) is 'Renames the slug of a symbol tree node. Updates the `slugPath` for the node and all its descendants.';

grant execute on function app_public.rename_symbol_node_slug(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_symbol_node_name(
  p_node_id uuid,
  p_new_name text
) returns app_public.symbol_tree as $$
declare
  user_id text := current_setting('jwt.claims.user_id', true);
  result app_public.symbol_tree;
begin
  perform app_private.assert_content_write();

  update app_public.symbol_tree
  set name = p_new_name, updated_by = user_id, updated_at = now()
  where id = p_node_id;

  select * into result from app_public.symbol_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile strict security definer set search_path = pg_catalog, public;

comment on function app_public.rename_symbol_node_name(uuid, text) is 'Updates the display name of a symbol tree node (folder or symbol) without affecting its slug.';

grant execute on function app_public.rename_symbol_node_name(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.update_symbol_node(
  p_node_id uuid,
  p_name text default null,
  p_slug text default null,
  p_icon text default null
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.update_tree_node_impl('app_public.symbol_tree', p_node_id, p_name, p_slug, p_icon);
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.update_symbol_node(uuid, text, text, text) is 'Updates the name, slug and icon of a symbol tree node in one step. A null `pName` or `pSlug` keeps the current value. A null `pIcon` resets to the default icon.';

grant execute on function app_public.update_symbol_node(uuid, text, text, text) to ":DB_ROLE_USER";


create or replace function app_public.duplicate_symbol_node(
  p_node_id uuid,
  p_order_index text
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.duplicate_tree_node_impl('app_public.symbol_tree', p_node_id, p_order_index);
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.duplicate_symbol_node(uuid, text) is 'Copies a symbol and the draft of its baseline variant to a new sibling at `pOrderIndex`. The copy gets the name suffix `(copy)` and a free slug derived as `<slug>-copy`, `<slug>-copy-2` and so on. Folders cannot be duplicated.';

grant execute on function app_public.duplicate_symbol_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.delete_symbol_node(
  p_node_id uuid
) returns uuid as $$
  select app_private.delete_tree_node_impl('app_public.symbol_tree', p_node_id)
$$ language sql volatile strict;

comment on function app_public.delete_symbol_node(uuid) is 'Deletes a symbol tree node. All descendant nodes are removed via cascade.';

grant execute on function app_public.delete_symbol_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.symbol_children(
  p_parent_id uuid default null
) returns setof app_public.symbol_tree
stable parallel safe rows 10
begin atomic
  select * from app_public.symbol_tree dt
  where (p_parent_id is null and dt.parent_id is null)
     or dt.parent_id = p_parent_id
  order by dt.order_index, dt.id;
end;

comment on function app_public.symbol_children(uuid) is 'Returns the direct children of a symbol tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes.';

grant execute on function app_public.symbol_children(uuid) to ":DB_ROLE_USER";


create or replace function app_public.fetch_symbol_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.symbol_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.symbol_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.symbol_tree dt
    where
      case
        when root_path is null then true
        else dt.path <@ root_path
      end
      and case
        when p_max_depth is null then true
        when root_path is null then nlevel(dt.path) <= p_max_depth
        else nlevel(dt.path) - root_depth <= p_max_depth
      end
    order by dt.sort_path, dt.id;
end;
$$ language plpgsql stable parallel safe rows 100;

comment on function app_public.fetch_symbol_subtree(uuid, int) is 'Returns all symbol tree nodes in a subtree as a flat list, ordered for depth-first traversal.';

grant execute on function app_public.fetch_symbol_subtree(uuid, int) to ":DB_ROLE_USER";


create or replace function app_public.resolve_symbol_path(
  p_url_path text
) returns app_public.symbol_tree
stable parallel safe strict
begin atomic
  select dt.*
  from app_public.symbol_tree dt
  where dt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_symbol_path(text) is 'Resolves a slash-separated path (e.g. `/navigation/header`) to a symbol tree node. Leading and trailing slashes are stripped.';

grant execute on function app_public.resolve_symbol_path(text) to ":DB_ROLE_USER";


create or replace function app_public.symbol_tree_default_variant(
  p_row app_public.symbol_tree
) returns app_public.document_variant
language sql stable as $$
  select * from app_public.resolve_default_variant(p_row.document_id)
  where p_row.document_id is not null;
$$;

comment on function app_public.symbol_tree_default_variant(app_public.symbol_tree) is 'The active variant for this symbol right now, falling back to the baseline if nothing is currently published. Null for folder rows.';

grant execute on function app_public.symbol_tree_default_variant(app_public.symbol_tree) to ":DB_ROLE_USER";
--! EndIncluded functions/symbol-tree.sql

create trigger _500_mark_document_orphan
  after delete on app_public.symbol_tree
  for each row execute function app_private.mark_document_orphan_on_tree_delete();
create trigger _500_clear_document_orphan
  after insert on app_public.symbol_tree
  for each row execute function app_private.clear_document_orphan_on_tree_link();

create trigger _900_graphql_insert
  after insert on app_public.symbol_tree
  for each row execute function app_private.tg__graphql_tree_insert('symbol_tree:all');
create trigger _900_graphql_update
  after update on app_public.symbol_tree
  referencing new table as new_rows
  for each statement execute function app_private.tg__graphql_tree_update('symbol_tree:all');
create trigger _900_graphql_delete
  after delete on app_public.symbol_tree
  referencing old table as old_rows
  for each statement execute function app_private.tg__graphql_tree_delete('symbol_tree:all');

--! split: 08-template-tree.sql
create type app_public.template_tree_node_type as enum ('folder', 'template');

create table app_public.template_tree (
  id          uuid primary key not null default uuidv7(),
  parent_id   uuid references app_public.template_tree(id) on delete cascade,
  document_id uuid references app_public.document(id) on delete set null,
  path        ltree not null,
  slug        text not null,
  slug_path   text not null,
  order_index text collate "C" not null default 'a0',
  sort_path   text collate "C" not null default 'a0',
  name        text not null default '',
  node_type   app_public.template_tree_node_type not null default 'folder',
  icon        text,
  created_by  text references app_auth."user"(id) on delete set null,
  updated_by  text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  search_text tsvector generated always as (
    setweight(app_private.search_vector(name), 'A') ||
    setweight(app_private.search_vector(replace(slug_path, '/', ' ')), 'B')
  ) stored,

  constraint template_tree_slug_unique_per_parent unique nulls not distinct (parent_id, slug),
  constraint template_tree_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'),
  constraint template_tree_document_check check (
    (node_type = 'folder' and document_id is null) or
    (node_type = 'template' and document_id is not null)
  )
);

comment on table app_public.template_tree is E'@interface mode:single type:node_type\n@type folder name:TemplateFolder\n@type template name:Template attributes:document_id\nA hierarchical tree for organizing page templates.';
comment on column app_public.template_tree.id is 'Unique identifier for the template tree node.';
comment on column app_public.template_tree.parent_id is 'Reference to the parent node. Null for root-level nodes.';
comment on column app_public.template_tree.document_id is 'Reference to the template document. Required for template nodes, null for folders.';
comment on column app_public.template_tree.path is E'@behavior -insert -update\nHierarchical path identifier for tree traversal.';
comment on column app_public.template_tree.slug is 'URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric).';
comment on column app_public.template_tree.slug_path is E'@behavior -insert -update\nSlug path for template resolution (URL-form, `/`-separated).';
comment on column app_public.template_tree.order_index is 'Fractional index string for sibling ordering, computed client-side.';
comment on column app_public.template_tree.sort_path is E'@behavior -insert -update\nSort key for stable tree ordering.';
comment on column app_public.template_tree.node_type is 'Node type discriminator: `folder` or `template`.';
comment on column app_public.template_tree.name is 'Display name of the template or folder. Empty string when unset; UI falls back to the slug.';
comment on column app_public.template_tree.icon is 'Optional icon key from the editor icon registry. Null uses the default template or folder icon.';
comment on column app_public.template_tree.search_text is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nSearch vector over the node name and slug path. Server-side only.';
comment on column app_public.template_tree.created_by is 'User who created this node.';
comment on column app_public.template_tree.updated_by is 'User who last modified this node.';

create index template_tree_path_gist_idx on app_public.template_tree using gist (path);
create unique index template_tree_slug_path_unique on app_public.template_tree (slug_path);
create index template_tree_parent_id_idx on app_public.template_tree(parent_id);
create unique index template_tree_document_id_unique on app_public.template_tree (document_id);
create index template_tree_parent_order_idx on app_public.template_tree(parent_id, order_index);
create index template_tree_sort_path_idx on app_public.template_tree(sort_path);
create index template_tree_search_text_gin_idx
  on app_public.template_tree using gin (search_text);

alter table app_public.template_tree enable row level security;

create policy template_tree_select on app_public.template_tree
  for select using ((select app_public.has_permission('content_read')));

grant select on app_public.template_tree to ":DB_ROLE_USER";

--! Included functions/template-tree-guards.sql
create or replace function app_private.enforce_template_tree_parent_shape() returns trigger as $$
declare
  parent_node_type text;
begin
  if new.parent_id is not null then
    select node_type into parent_node_type
    from app_public.template_tree where id = new.parent_id;

    if parent_node_type is distinct from 'folder' then
      raise exception 'Templates and folders can only live inside folders or at the root';
    end if;
  end if;
  return new;
end;
$$ language plpgsql;
--! EndIncluded functions/template-tree-guards.sql

create trigger enforce_template_tree_parent_shape
  before insert or update of parent_id on app_public.template_tree
  for each row execute function app_private.enforce_template_tree_parent_shape();

--! Included functions/template-tree.sql
create or replace function app_public.add_template_node(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.template_tree_node_type default 'folder',
  p_document_id uuid default null,
  p_order_index text default null,
  p_name text default ''
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.add_tree_node_impl(
    'app_public.template_tree', p_parent_id, p_slug, p_document_id, p_order_index, p_node_type::text, p_name
  );
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.add_template_node(uuid, text, app_public.template_tree_node_type, uuid, text, text) is 'Creates a new template tree node (folder or template) under the given parent. A folder without `pSlug` takes one derived from `pName`.';

grant execute on function app_public.add_template_node(uuid, text, app_public.template_tree_node_type, uuid, text, text) to ":DB_ROLE_USER";

create or replace function app_public.create_template_with_document(
  p_document_id uuid,
  p_data bytea,
  p_slug text,
  p_name text,
  p_order_index text,
  p_parent_id uuid default null
) returns app_public.template_tree as $$
begin
  perform app_public.create_document_with_content(p_document_id, p_data);
  return app_public.add_template_node(
    p_parent_id, p_slug, 'template', p_document_id, p_order_index, p_name
  );
end;
$$ language plpgsql volatile;

comment on function app_public.create_template_with_document(uuid, bytea, text, text, text, uuid) is 'Creates a template document, its baseline variant and its template tree node in one transaction, so a failed insert (such as a slug conflict) leaves nothing behind.';

grant execute on function app_public.create_template_with_document(uuid, bytea, text, text, text, uuid) to ":DB_ROLE_USER";


create or replace function app_public.move_template_node(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.move_tree_node_impl(
    'app_public.template_tree', p_node_id, p_new_parent_id, p_new_order_index
  );
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_template_node(uuid, uuid, text) is 'Moves a template tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle.';

grant execute on function app_public.move_template_node(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.reorder_template_node(
  p_node_id uuid,
  p_new_order_index text
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.reorder_tree_node_impl(
    'app_public.template_tree', p_node_id, p_new_order_index
  );
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.reorder_template_node(uuid, text) is 'Updates the order index of a template tree node to change its position among siblings.';

grant execute on function app_public.reorder_template_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_template_node_slug(
  p_node_id uuid,
  p_new_slug text
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.rename_tree_node_slug_impl(
    'app_public.template_tree', p_node_id, p_new_slug
  );
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.rename_template_node_slug(uuid, text) is 'Renames the slug of a template tree node. Updates the `slugPath` for the node and all its descendants.';

grant execute on function app_public.rename_template_node_slug(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_template_node_name(
  p_node_id uuid,
  p_new_name text
) returns app_public.template_tree as $$
declare
  user_id text := current_setting('jwt.claims.user_id', true);
  result app_public.template_tree;
begin
  perform app_private.assert_content_write();

  update app_public.template_tree
  set name = p_new_name, updated_by = user_id, updated_at = now()
  where id = p_node_id;

  select * into result from app_public.template_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile strict security definer set search_path = pg_catalog, public;

comment on function app_public.rename_template_node_name(uuid, text) is 'Updates the display name of a template tree node (folder or template) without affecting its slug.';

grant execute on function app_public.rename_template_node_name(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.update_template_node(
  p_node_id uuid,
  p_name text default null,
  p_slug text default null,
  p_icon text default null
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.update_tree_node_impl('app_public.template_tree', p_node_id, p_name, p_slug, p_icon);
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.update_template_node(uuid, text, text, text) is 'Updates the name, slug and icon of a template tree node in one step. A null `pName` or `pSlug` keeps the current value. A null `pIcon` resets to the default icon.';

grant execute on function app_public.update_template_node(uuid, text, text, text) to ":DB_ROLE_USER";


create or replace function app_public.duplicate_template_node(
  p_node_id uuid,
  p_order_index text
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.duplicate_tree_node_impl('app_public.template_tree', p_node_id, p_order_index);
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.duplicate_template_node(uuid, text) is 'Copies a template and the draft of its baseline variant to a new sibling at `pOrderIndex`. The copy gets the name suffix `(copy)` and a free slug derived as `<slug>-copy`, `<slug>-copy-2` and so on. Folders cannot be duplicated.';

grant execute on function app_public.duplicate_template_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.delete_template_node(
  p_node_id uuid
) returns uuid as $$
  select app_private.delete_tree_node_impl('app_public.template_tree', p_node_id)
$$ language sql volatile strict;

comment on function app_public.delete_template_node(uuid) is 'Deletes a template tree node. All descendant nodes are removed via cascade.';

grant execute on function app_public.delete_template_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.template_children(
  p_parent_id uuid default null
) returns setof app_public.template_tree
stable parallel safe rows 10
begin atomic
  select * from app_public.template_tree dt
  where (p_parent_id is null and dt.parent_id is null)
     or dt.parent_id = p_parent_id
  order by dt.order_index, dt.id;
end;

comment on function app_public.template_children(uuid) is 'Returns the direct children of a template tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes.';

grant execute on function app_public.template_children(uuid) to ":DB_ROLE_USER";


create or replace function app_public.fetch_template_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.template_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.template_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.template_tree dt
    where
      case
        when root_path is null then true
        else dt.path <@ root_path
      end
      and case
        when p_max_depth is null then true
        when root_path is null then nlevel(dt.path) <= p_max_depth
        else nlevel(dt.path) - root_depth <= p_max_depth
      end
    order by dt.sort_path, dt.id;
end;
$$ language plpgsql stable parallel safe rows 100;

comment on function app_public.fetch_template_subtree(uuid, int) is 'Returns all template tree nodes in a subtree as a flat list, ordered for depth-first traversal.';

grant execute on function app_public.fetch_template_subtree(uuid, int) to ":DB_ROLE_USER";


create or replace function app_public.resolve_template_path(
  p_url_path text
) returns app_public.template_tree
stable parallel safe strict
begin atomic
  select dt.*
  from app_public.template_tree dt
  where dt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_template_path(text) is 'Resolves a slash-separated path (e.g. `navigation/header`) to a template tree node.';

grant execute on function app_public.resolve_template_path(text) to ":DB_ROLE_USER";


create or replace function app_public.template_tree_default_variant(
  p_row app_public.template_tree
) returns app_public.document_variant
language sql stable as $$
  select * from app_public.resolve_default_variant(p_row.document_id)
  where p_row.document_id is not null;
$$;

comment on function app_public.template_tree_default_variant(app_public.template_tree) is 'The baseline variant holding this template''s content. Null for folder rows.';

grant execute on function app_public.template_tree_default_variant(app_public.template_tree) to ":DB_ROLE_USER";
--! EndIncluded functions/template-tree.sql

create trigger _500_mark_document_orphan
  after delete on app_public.template_tree
  for each row execute function app_private.mark_document_orphan_on_tree_delete();
create trigger _500_clear_document_orphan
  after insert on app_public.template_tree
  for each row execute function app_private.clear_document_orphan_on_tree_link();

create trigger _900_graphql_insert
  after insert on app_public.template_tree
  for each row execute function app_private.tg__graphql_tree_insert('template_tree:all');
create trigger _900_graphql_update
  after update on app_public.template_tree
  referencing new table as new_rows
  for each statement execute function app_private.tg__graphql_tree_update('template_tree:all');
create trigger _900_graphql_delete
  after delete on app_public.template_tree
  referencing old table as old_rows
  for each statement execute function app_private.tg__graphql_tree_delete('template_tree:all');

--! split: 09-audit.sql
-- Documents and symbols are audited when a publish applies; templates and
-- asset nodes have no publish flow, so they are audited on direct edits.

create type app_public.audit_action as enum (
  'PUBLISH_APPLIED', 'PUBLISH_FAILED',
  'TEMPLATE_CREATED', 'TEMPLATE_UPDATED', 'TEMPLATE_MOVED', 'TEMPLATE_RENAMED', 'TEMPLATE_DELETED',
  'ASSET_CREATED', 'ASSET_UPDATED', 'ASSET_MOVED', 'ASSET_RENAMED', 'ASSET_DELETED',
  'USER_CREATED', 'USER_INVITED', 'INVITE_RESENT', 'INVITE_REVOKED', 'USER_ROLE_CHANGED',
  'USER_BANNED', 'USER_UNBANNED', 'USER_SESSIONS_REVOKED', 'USER_DELETED',
  'IDENTITY_PROVIDER_CREATED', 'IDENTITY_PROVIDER_UPDATED', 'IDENTITY_PROVIDER_DELETED',
  'OAUTH_CLIENT_CREATED', 'OAUTH_CLIENT_SECRET_ROTATED', 'OAUTH_CLIENT_UPDATED', 'OAUTH_CLIENT_DELETED',
  'AUTH_SETTINGS_UPDATED',
  'ASSET_UPLOADED', 'ASSET_METADATA_UPDATED',
  'OAUTH_CONSENT_GRANTED', 'OAUTH_CONSENT_REVOKED',
  'VARIANT_CREATED', 'VARIANT_UPDATED', 'VARIANT_DELETED',
  'COLLECTION_ITEM_CREATED', 'COLLECTION_ITEM_UPDATED', 'COLLECTION_ITEM_MOVED',
  'COLLECTION_ITEM_DELETED', 'COLLECTION_ITEM_RESTORED', 'COLLECTION_ITEM_PURGED',
  'ASSET_PURGED', 'ASSET_REPLACED', 'ASSET_VERSION_RESTORED',
  'TEMPLATE_PURGED', 'PAGE_PURGED', 'SYMBOL_PURGED'
);

create type app_public.audit_entity_type as enum (
  'publish', 'template', 'asset', 'admin', 'variant', 'collection_item', 'content_node'
);

create table app_public.audit_log (
  id          uuid primary key not null default uuidv7(),
  action      app_public.audit_action not null,
  entity_type app_public.audit_entity_type not null,
  entity_id   uuid not null,
  user_id     text references app_auth."user"(id) on delete set null,
  client_id   text default app_public.current_client_id(),
  created_at  timestamptz not null default now()
);

comment on table app_public.audit_log is E'@interface mode:relational type:entity_type\n@type publish references:app_public.audit_publish_detail\n@type template references:app_public.audit_template_detail\n@type asset references:app_public.audit_asset_detail\n@type admin references:app_public.audit_admin_detail\n@type variant references:app_public.audit_variant_detail\n@type collection_item references:app_public.audit_collection_item_detail\n@type content_node references:app_public.audit_content_node_detail\n@behavior -insert -update -delete\nAudit trail for content management and administration operations. Documents and symbols are audited at publish time, their permanent deletion from the trash as `content_node` rows; templates, asset tree nodes, asset uploads, variant settings and collection item lifecycle changes are audited on direct edits; user, identity-provider, OAuth-client, OAuth-consent and login-settings changes are audited as `admin` rows. `auditEvents` flattens all of it into one timeline.';
comment on column app_public.audit_log.action is 'The action that was performed.';
comment on column app_public.audit_log.entity_type is 'The type of entity that was affected.';
comment on column app_public.audit_log.entity_id is 'For publish-entity rows: the `Publish` row id. For template rows: the `TemplateTree` row id. For asset tree rows: the `AssetTree` row id; for `ASSET_UPLOADED`, `ASSET_METADATA_UPDATED`, `ASSET_REPLACED` and `ASSET_VERSION_RESTORED` rows: the `Asset` id. For variant rows: the `DocumentVariant` id. For collection item rows: the `CollectionItem` id. For content node rows: the `DocumentTree` or `SymbolTree` row id the trash entry had, or the `Document` id of an entry without a node. For admin rows: the audit row id itself, since users, clients and providers have text ids (see `AuditAdminDetail`).';
comment on column app_public.audit_log.user_id is 'The user who performed the action. Null for system actions and for changes made with the ops CLI, which has no session.';
comment on column app_public.audit_log.client_id is 'The OAuth client the action went through: an app acting for the user, or a machine client acting as itself. Null for first-party sessions, the ops CLI and system actions.';

create index audit_log_entity_idx on app_public.audit_log(entity_type, entity_id);
create index audit_log_user_idx on app_public.audit_log(user_id, created_at desc, id desc);
create index audit_log_entity_text_idx on app_public.audit_log((entity_id::text));
create index audit_log_created_idx on app_public.audit_log(created_at desc, id desc);
create index audit_log_client_idx on app_public.audit_log(client_id) where client_id is not null;
create index audit_log_deleted_entity_idx
  on app_public.audit_log (entity_type, entity_id, created_at desc, id desc)
  where action in ('TEMPLATE_DELETED', 'ASSET_DELETED');


create table app_public.audit_publish_detail (
  audit_id        uuid primary key references app_public.audit_log(id) on delete cascade,
  -- No FK on publish_id: this table is created before publish (see 12-publish.sql)
  -- and we want audits to outlive deleted publishes anyway.
  publish_id      uuid,
  comment         text,
  contributors    text[] not null default '{}',
  op_count        int not null default 0,
  applied_count   int not null default 0,
  failed_count    int not null default 0,
  skipped_count   int not null default 0,
  affected_docs   uuid[] not null default '{}',
  tree_changes    jsonb
);

comment on table app_public.audit_publish_detail is E'@behavior -insert -update -delete\nOne row per applied publish. Summarises which docs were affected and who contributed; its content changes are listed by `changes`.';
comment on column app_public.audit_publish_detail.comment is 'The publish comment at the time it was applied.';
comment on column app_public.audit_publish_detail.contributors is 'All editors who contributed to this publish.';
comment on column app_public.audit_publish_detail.tree_changes is E'@behavior -attribute:select\nPer-op summary of tree ops. Read via `AuditPublishDetail.treeChangesDetail` (typed).';

-- Exactly one audit row per publish; guards against double-writes on worker retry.
create unique index audit_publish_detail_one_per_publish
  on app_public.audit_publish_detail (publish_id)
  where publish_id is not null;


create table app_public.audit_template_detail (
  audit_id      uuid primary key references app_public.audit_log(id) on delete cascade,
  slug          text,
  slug_path     text,
  parent_id     uuid,
  node_type     text,
  document_id   uuid,
  old_slug      text,
  old_slug_path text,
  old_parent_id uuid,
  name          text,
  order_index   text
);

comment on table app_public.audit_template_detail is E'@behavior -insert -update -delete\nDetail data for template direct-edit audit entries. Deletion rows are the source for `restoreDeletedTemplateNode`; `TEMPLATE_PURGED` rows record nodes deleted permanently from the trash.';
comment on column app_public.audit_template_detail.order_index is 'Sibling order of the node at the time of the action.';

create index audit_template_detail_document_idx on app_public.audit_template_detail (document_id);


create table app_public.audit_asset_detail (
  audit_id      uuid primary key references app_public.audit_log(id) on delete cascade,
  slug          text,
  slug_path     text,
  parent_id     uuid,
  node_type     text,
  asset_id      uuid,
  old_slug      text,
  old_slug_path text,
  old_parent_id uuid,
  name          text,
  order_index   text
);

comment on table app_public.audit_asset_detail is E'@behavior -insert -update -delete\nDetail data for asset tree direct-edit audit entries. Deletion rows are the source for `restoreDeletedAssetNode`; `ASSET_PURGED` rows record nodes deleted permanently from the trash.';
comment on column app_public.audit_asset_detail.asset_id is 'The linked asset. Null for folder nodes.';
comment on column app_public.audit_asset_detail.order_index is 'Sibling order of the node at the time of the action.';


create table app_public.audit_variant_detail (
  audit_id         uuid primary key references app_public.audit_log(id) on delete cascade,
  document_id      uuid not null,
  variant_id       uuid not null,
  display_name     text not null,
  start_at         timestamptz,
  end_at           timestamptz,
  order_index      text not null,
  old_display_name text,
  old_start_at     timestamptz,
  old_end_at       timestamptz,
  old_order_index  text
);

comment on table app_public.audit_variant_detail is E'@behavior -insert -update -delete\nDetail data for variant settings audit entries: the name, schedule window and order of the variant after the action, plus the previous values for updates.';
comment on column app_public.audit_variant_detail.document_id is 'The document the variant belongs to. Kept as a plain id so the row outlives the document.';
comment on column app_public.audit_variant_detail.old_display_name is 'Previous display name. Null unless the action changed it.';
comment on column app_public.audit_variant_detail.old_start_at is 'Previous window start. Null unless the action changed it.';
comment on column app_public.audit_variant_detail.old_end_at is 'Previous window end. Null unless the action changed it.';
comment on column app_public.audit_variant_detail.old_order_index is 'Previous sibling order. Null unless the action changed it.';

create index audit_variant_detail_document_idx on app_public.audit_variant_detail (document_id);


create table app_public.audit_collection_item_detail (
  audit_id        uuid primary key references app_public.audit_log(id) on delete cascade,
  collection_name text not null,
  title           text
);

comment on table app_public.audit_collection_item_detail is E'@behavior -insert -update -delete\nDetail data for collection item audit entries: created, deleted, restored, moved and purged items, and saved edits in collections without a publish flow. Edits of publishable items are audited when published.';
comment on column app_public.audit_collection_item_detail.collection_name is 'The item''s collection.';
comment on column app_public.audit_collection_item_detail.title is 'The item''s title when the action happened. Null when it had none.';


create table app_public.audit_content_node_detail (
  audit_id    uuid primary key references app_public.audit_log(id) on delete cascade,
  slug        text,
  slug_path   text,
  parent_id   uuid,
  node_type   text,
  document_id uuid,
  name        text
);

comment on table app_public.audit_content_node_detail is E'@behavior -insert -update -delete\nDetail data for pages, symbols and their folders deleted permanently from the trash (`PAGE_PURGED`, `SYMBOL_PURGED`): the last-known identity of the trash entry.';
comment on column app_public.audit_content_node_detail.slug_path is 'Null for page folders and for entries without a node.';
comment on column app_public.audit_content_node_detail.node_type is '`folder` or the tree''s leaf kind (`document`, `symbol`).';
comment on column app_public.audit_content_node_detail.document_id is 'The deleted document. Null for folders.';

create index audit_content_node_detail_document_idx on app_public.audit_content_node_detail (document_id);


alter table app_public.audit_log enable row level security;
alter table app_public.audit_publish_detail enable row level security;
alter table app_public.audit_template_detail enable row level security;
alter table app_public.audit_asset_detail enable row level security;
alter table app_public.audit_variant_detail enable row level security;
alter table app_public.audit_collection_item_detail enable row level security;
alter table app_public.audit_content_node_detail enable row level security;

create policy audit_log_admin_select on app_public.audit_log
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_publish_detail_admin_select on app_public.audit_publish_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_template_detail_admin_select on app_public.audit_template_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_asset_detail_admin_select on app_public.audit_asset_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_variant_detail_admin_select on app_public.audit_variant_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_collection_item_detail_admin_select on app_public.audit_collection_item_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_content_node_detail_admin_select on app_public.audit_content_node_detail
  for select using ((select app_public.has_permission('audit_read')));

grant select on app_public.audit_log to ":DB_ROLE_USER";
grant select on app_public.audit_publish_detail to ":DB_ROLE_USER";
grant select on app_public.audit_template_detail to ":DB_ROLE_USER";
grant select on app_public.audit_asset_detail to ":DB_ROLE_USER";
grant select on app_public.audit_variant_detail to ":DB_ROLE_USER";
grant select on app_public.audit_collection_item_detail to ":DB_ROLE_USER";
grant select on app_public.audit_content_node_detail to ":DB_ROLE_USER";


--! Included functions/audit-tree.sql
-- Templates and assets have no publish flow, so their tree edits are audited
-- directly. TG_ARGV[0] is the tree kind.
create or replace function app_private.audit_tree_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
declare
  audit_id uuid := uuidv7();
  v_tree text := TG_ARGV[0];
  v_row record;
  action app_public.audit_action;
begin
  if TG_OP = 'DELETE' then v_row := OLD; else v_row := NEW; end if;

  action := (upper(v_tree) || case TG_OP
    when 'INSERT' then '_CREATED'
    when 'DELETE' then '_DELETED'
    else case
      when OLD.parent_id is distinct from NEW.parent_id then '_MOVED'
      when OLD.slug is distinct from NEW.slug then '_RENAMED'
      else '_UPDATED'
    end
  end)::app_public.audit_action;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (audit_id, action, v_tree::app_public.audit_entity_type, v_row.id, app_public.current_user_id());

  if v_tree = 'template' then
    insert into app_public.audit_template_detail
      (audit_id, slug, slug_path, parent_id, node_type, document_id, old_slug, old_slug_path, old_parent_id, name, order_index)
    values (
      audit_id, v_row.slug, v_row.slug_path::text, v_row.parent_id, v_row.node_type::text, v_row.document_id,
      case when TG_OP != 'INSERT' then OLD.slug end,
      case when TG_OP != 'INSERT' then OLD.slug_path::text end,
      case when TG_OP != 'INSERT' then OLD.parent_id end,
      v_row.name, v_row.order_index
    );
  else
    insert into app_public.audit_asset_detail
      (audit_id, slug, slug_path, parent_id, node_type, asset_id, old_slug, old_slug_path, old_parent_id, name, order_index)
    values (
      audit_id, v_row.slug, v_row.slug_path::text, v_row.parent_id, v_row.node_type::text, v_row.asset_id,
      case when TG_OP != 'INSERT' then OLD.slug end,
      case when TG_OP != 'INSERT' then OLD.slug_path::text end,
      case when TG_OP != 'INSERT' then OLD.parent_id end,
      v_row.name, v_row.order_index
    );
  end if;

  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;
--! EndIncluded functions/audit-tree.sql

create trigger audit_template_tree
  after insert or update or delete on app_public.template_tree
  for each row execute function app_private.audit_tree_trigger('template');


--! Included functions/audit-variant.sql
-- Skips the implicit baseline variant of a new document and cascaded deletes.
create or replace function app_private.audit_variant_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
declare
  v_audit_id uuid := uuidv7();
  v_row app_public.document_variant;
  v_action app_public.audit_action;
begin
  if TG_OP = 'DELETE' then v_row := OLD; else v_row := NEW; end if;

  if TG_OP = 'INSERT' and not exists (
    select 1 from app_public.document_variant
    where document_id = NEW.document_id and id <> NEW.id
  ) then
    return NEW;
  end if;

  if TG_OP = 'DELETE' and not exists (
    select 1 from app_public.document where id = OLD.document_id
  ) then
    return OLD;
  end if;

  v_action := case TG_OP
    when 'INSERT' then 'VARIANT_CREATED'
    when 'DELETE' then 'VARIANT_DELETED'
    else 'VARIANT_UPDATED'
  end;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (v_audit_id, v_action, 'variant', v_row.id, app_public.current_user_id());

  insert into app_public.audit_variant_detail
    (audit_id, document_id, variant_id, display_name, start_at, end_at, order_index,
     old_display_name, old_start_at, old_end_at, old_order_index)
  values (
    v_audit_id, v_row.document_id, v_row.id, v_row.display_name, v_row.start_at, v_row.end_at, v_row.order_index,
    case when TG_OP = 'UPDATE' and OLD.display_name is distinct from NEW.display_name then OLD.display_name end,
    case when TG_OP = 'UPDATE' and OLD.start_at is distinct from NEW.start_at then OLD.start_at end,
    case when TG_OP = 'UPDATE' and OLD.end_at is distinct from NEW.end_at then OLD.end_at end,
    case when TG_OP = 'UPDATE' and OLD.order_index is distinct from NEW.order_index then OLD.order_index end
  );

  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;
--! EndIncluded functions/audit-variant.sql

create trigger audit_document_variant
  after insert or delete on app_public.document_variant
  for each row execute function app_private.audit_variant_trigger();

create trigger audit_document_variant_update
  after update of display_name, start_at, end_at, order_index on app_public.document_variant
  for each row when (
    OLD.display_name is distinct from NEW.display_name
    or OLD.start_at is distinct from NEW.start_at
    or OLD.end_at is distinct from NEW.end_at
    or OLD.order_index is distinct from NEW.order_index
  )
  execute function app_private.audit_variant_trigger();

--! split: 10-publishing.sql
--! Included functions/publish-document.sql
create or replace function app_public.publish_document(
  p_document_id uuid,
  p_variant_id  uuid default null
) returns app_public.document as $$
declare
  doc app_public.document;
  user_id text := app_public.current_user_id();
  publish_id uuid;
  op_id uuid;
  v_variant_id uuid := coalesce(p_variant_id, app_private.baseline_variant_id(p_document_id));
  v_variant_document_id uuid;
  v_op_status text;
  v_op_error text;
begin
  perform app_private.assert_publisher();
  perform app_private.lock_tree('app_public.published_tree');

  select document_id
    into v_variant_document_id
  from app_public.document_variant
  where id = v_variant_id;

  if v_variant_id is null then
    raise exception 'document % has no variants', p_document_id;
  end if;
  if v_variant_document_id is distinct from p_document_id then
    raise exception 'Variant % does not belong to document %', v_variant_id, p_document_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  insert into app_public.publish (status, created_by, submitted_by, submitted_via, submitted_at, contributors)
  values ('applying', user_id, user_id, app_public.current_client_id(), now(), array[user_id])
  returning id into publish_id;

  insert into app_public.publish_operation
    (publish_id, tree, operation, target_id, status, created_by)
  values
    (publish_id, coalesce(app_private.tree_kind_for_document(p_document_id), 'document'),
     'publish_content', v_variant_id, 'pending', user_id)
  returning id into op_id;

  -- apply_publish_content swallows exceptions to set op.status='failed' (so
  -- the batch worker can keep processing other ops). For this synchronous
  -- single-op path that's wrong; verify the op landed and abort the whole
  -- transaction otherwise so we don't mutate published_tree + audit on a
  -- failed apply.
  perform app_private.apply_publish_content(op_id);

  select status, error_reason into v_op_status, v_op_error
  from app_public.publish_operation where id = op_id;
  if v_op_status <> 'applied' then
    raise exception 'publish_document failed: %', coalesce(v_op_error, 'unknown');
  end if;

  perform app_private.upsert_published_tree_for_document(p_document_id);
  perform app_private.upsert_published_symbol_for_document(p_document_id);

  update app_public.publish set status = 'applied', applied_at = now() where id = publish_id;

  perform app_private.write_publish_audit(publish_id);

  select * into strict doc from app_public.document where id = p_document_id;
  return doc;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.publish_document(uuid, uuid) is 'Publishes a single document synchronously. With `pVariantId` null, publishes the baseline variant.';

grant execute on function app_public.publish_document(uuid, uuid) to ":DB_ROLE_USER";
--! EndIncluded functions/publish-document.sql

--! split: 12-published-tree.sql
create table app_public.published_tree (
  id           uuid primary key not null,
  parent_id    uuid references app_public.published_tree(id) on delete cascade,
  document_id  uuid references app_public.document(id) on delete cascade,
  path         ltree not null,
  slug         text,
  slug_path    text,
  order_index  text collate "C" not null default 'a0',
  sort_path    text collate "C" not null default 'a0',
  name         text not null default '',
  type         text,
  node_type    app_public.document_tree_node_type not null default 'document',
  icon         text,
  published_at timestamptz not null default now(),
  published_by text references app_auth."user"(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint published_tree_slug_format check (slug is null or slug = '' or slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'),
  constraint published_tree_root_document check (slug <> '' or parent_id is null),
  -- Deferrable so one publish can swap or reuse paths; checked once after all its tree ops.
  constraint published_tree_slug_path_unique unique (slug_path) deferrable initially immediate,
  constraint published_tree_shape_check check (
    (node_type = 'folder' and document_id is null and type is null and slug_path is null and slug is null) or
    (node_type = 'document' and document_id is not null and slug_path is not null and slug is not null)
  )
);

comment on table app_public.published_tree is 'The live (published) tree structure. URL resolution reads from here.';
comment on column app_public.published_tree.id is 'Matches the `rowId` of the corresponding `DocumentTree` node (1:1).';
comment on column app_public.published_tree.slug_path is 'Folders are URL-transparent, so folder rows have a null `slugPath`.';
comment on column app_public.published_tree.published_at is 'When this node was last applied to the mirror.';
comment on column app_public.published_tree.published_by is 'The user whose publish caused the last apply.';

comment on constraint published_tree_slug_path_unique on app_public.published_tree is E'@behavior -single';

create index published_tree_path_gist_idx on app_public.published_tree using gist (path);
create index published_tree_parent_id_idx on app_public.published_tree (parent_id);
create index published_tree_parent_order_idx on app_public.published_tree (parent_id, order_index);
create index published_tree_sort_path_idx on app_public.published_tree (sort_path);
create unique index published_tree_document_id_unique on app_public.published_tree (document_id);

alter table app_public.published_tree enable row level security;

create policy published_tree_select on app_public.published_tree
  for select using ((select app_private.can_read_content()));

grant select on app_public.published_tree to ":DB_ROLE_USER";

-- Lives here because it references published_tree. content_read_published
-- (renderer, cache invalidation) may only see draft nodes that already have a
-- published mirror.
create policy document_tree_select on app_public.document_tree
  for select using (
    (select app_public.has_permission('content_read'))
    or (
      (select app_public.has_permission('content_read_published'))
      and exists (
        select 1 from app_public.published_tree pt where pt.id = document_tree.id
      )
    )
  );


create table app_public.published_symbol_tree (
  id           uuid primary key not null,
  parent_id    uuid references app_public.published_symbol_tree(id) on delete cascade,
  document_id  uuid references app_public.document(id) on delete cascade,
  slug         text not null,
  slug_path    text not null,
  order_index  text collate "C" not null default 'a0',
  name         text not null default '',
  node_type    app_public.symbol_tree_node_type not null default 'folder',
  icon         text,
  published_at timestamptz not null default now(),
  published_by text references app_auth."user"(id) on delete set null,
  updated_at   timestamptz not null default now(),

  -- Deferrable so one publish can swap or reuse paths; checked once after all its tree ops.
  constraint published_symbol_tree_slug_path_unique unique (slug_path) deferrable initially immediate,
  constraint published_symbol_tree_shape_check check (
    (node_type = 'folder' and document_id is null) or
    (node_type = 'symbol' and document_id is not null)
  )
);

comment on table app_public.published_symbol_tree is 'The live (published) symbol tree. Published symbol lookups by slug path read from here, so draft renames, moves and deletes take effect only once published.';
comment on column app_public.published_symbol_tree.id is 'Matches the `rowId` of the corresponding `SymbolTree` node (1:1).';
comment on column app_public.published_symbol_tree.slug_path is 'The live slug path, folder slugs included (e.g. `navigation/header`).';

comment on constraint published_symbol_tree_slug_path_unique on app_public.published_symbol_tree is E'@behavior -single';

create index published_symbol_tree_parent_id_idx on app_public.published_symbol_tree (parent_id);
create unique index published_symbol_tree_document_id_unique on app_public.published_symbol_tree (document_id);

alter table app_public.published_symbol_tree enable row level security;

create policy published_symbol_tree_select on app_public.published_symbol_tree
  for select using ((select app_private.can_read_content()));

grant select on app_public.published_symbol_tree to ":DB_ROLE_USER";

create policy symbol_tree_select on app_public.symbol_tree
  for select using (
    (select app_public.has_permission('content_read'))
    or (
      (select app_public.has_permission('content_read_published'))
      and exists (
        select 1 from app_public.published_symbol_tree pst where pst.id = symbol_tree.id
      )
    )
  );


--! Included functions/published-tree.sql
create or replace function app_public.resolve_published_path(
  p_url_path text
) returns app_public.published_tree
stable parallel safe strict
begin atomic
  select pt.*
  from app_public.published_tree pt
  where pt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_published_path(text) is 'Resolves a URL path against the live (published) tree. Leading and trailing slashes are stripped; otherwise the input matches `slugPath` verbatim (URL-form text).';

grant execute on function app_public.resolve_published_path(text) to ":DB_ROLE_USER";

create or replace function app_public.resolve_published_symbol_path(
  p_url_path text
) returns app_public.published_symbol_tree
stable parallel safe strict
begin atomic
  select ps.*
  from app_public.published_symbol_tree ps
  where ps.slug_path = trim(both '/' from p_url_path) and ps.node_type = 'symbol';
end;

comment on function app_public.resolve_published_symbol_path(text) is 'Resolves a symbol path (e.g. `/navigation/header`) against the live (published) symbol tree. Leading and trailing slashes are stripped.';

grant execute on function app_public.resolve_published_symbol_path(text) to ":DB_ROLE_USER";

create or replace function app_public.published_tree_breadcrumb(
  p_row app_public.published_tree
) returns setof app_public.published_tree
language sql stable as $$
  select pt.*
  from app_public.published_tree pt
  where pt.path operator(public.@>) p_row.path
  order by public.nlevel(pt.path);
$$;

comment on function app_public.published_tree_breadcrumb(app_public.published_tree) is 'Ancestor chain for this row, ordered root → self.';

grant execute on function app_public.published_tree_breadcrumb(app_public.published_tree) to ":DB_ROLE_USER";
--! EndIncluded functions/published-tree.sql

--! split: 13-publish.sql
create type app_public.publish_status as enum (
  'draft', 'pending', 'applying', 'applied', 'failed'
);

create type app_public.publish_op_status as enum (
  'pending', 'applied', 'failed', 'skipped'
);

create type app_public.publish_op_kind as enum (
  'add', 'move', 'rename_slug', 'update_metadata', 'delete', 'publish_content', 'unpublish'
);

create type app_public.publish_tree_kind as enum ('document', 'symbol', 'collection');


create table app_public.publish (
  id           uuid primary key not null default uuidv7(),
  status       app_public.publish_status not null default 'draft',
  comment      text,
  submitted_at timestamptz,
  applied_at   timestamptz,
  error_reason text,
  created_by   text references app_auth."user"(id) on delete set null,
  submitted_by text references app_auth."user"(id) on delete set null,
  submitted_via text,
  contributors text[] not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table app_public.publish is E'@behavior -insert -update -delete\nThe unit of editor intent that groups operations to apply atomically, like a git commit.';
comment on column app_public.publish.status is 'Lifecycle: draft → pending → applying → applied | failed.';
comment on column app_public.publish.comment is 'Optional human description ("Q3 release", "Fix typo on /about").';
comment on column app_public.publish.submitted_via is E'@behavior -attribute:select\nThe OAuth client the submitter acted through. Null for first-party sessions.';

-- One global draft publish at a time. Anyone with the publisher role can
-- submit it. `created_by` is informational only (first author who touched
-- the draft).
create unique index publish_only_one_draft
  on app_public.publish ((true))
  where status = 'draft';

create index publish_status_idx on app_public.publish (status);
create index publish_created_by_idx on app_public.publish (created_by, created_at desc);
create index publish_applied_at_idx on app_public.publish (applied_at) where applied_at is not null;


create table app_public.publish_operation (
  id                        uuid primary key not null default uuidv7(),
  publish_id                uuid not null references app_public.publish(id) on delete cascade,
  tree                      app_public.publish_tree_kind not null,
  operation                 app_public.publish_op_kind not null,
  target_id                 uuid not null,
  payload                   jsonb not null default '{}',
  expected_prior_state      jsonb,
  before_tree_state         jsonb,
  deleted_subtree_snapshot  jsonb,
  status                    app_public.publish_op_status not null default 'pending',
  applied_at                timestamptz,
  error_reason              text,
  -- How many submit cycles this op has failed across. Carry-on-failure
  -- increments and refuses to re-carry past MAX_CARRY_ATTEMPTS so a poison
  -- pill doesn't reappear in every draft forever.
  attempt_count             int not null default 0,
  created_by                text references app_auth."user"(id) on delete set null,
  created_via               text default app_public.current_client_id(),
  applied_by                text references app_auth."user"(id) on delete set null,
  applied_via               text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  document_ref              uuid generated always as (nullif(coalesce(
    payload ->> 'document_id',
    before_tree_state ->> 'document_id',
    expected_prior_state ->> 'document_id'), '')::uuid) stored,
  snapshot_document_ids     jsonb generated always as (
    jsonb_path_query_array(deleted_subtree_snapshot, '$[*].document.id')) stored
);

comment on table app_public.publish_operation is E'@interface mode:single type:operation\n@type add name:PublishOperationAdd\n@type move name:PublishOperationMove\n@type rename_slug name:PublishOperationRenameSlug\n@type update_metadata name:PublishOperationUpdateMetadata\n@type delete name:PublishOperationDelete\n@type publish_content name:PublishOperationPublishContent\n@type unpublish name:PublishOperationUnpublish\n@behavior -insert -update -delete\nOne operation within a publish.';
comment on column app_public.publish_operation.target_id is 'For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id. For `collection` ops: the `CollectionItem` id.';
comment on column app_public.publish_operation.document_ref is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nThe document a tree op concerns, from its payload or saved prior state. Null for content ops and when none was recorded.';
comment on column app_public.publish_operation.applied_by is E'@behavior -attribute:select\nThe user who submitted the publish that applied this operation. Null for operations not applied and once the user was deleted.';
comment on column app_public.publish_operation.created_via is E'@behavior -attribute:select\nThe OAuth client the author of this operation acted through. Null for first-party sessions.';
comment on column app_public.publish_operation.applied_via is E'@behavior -attribute:select\nThe OAuth client the submitter of the applying publish acted through. Null for first-party sessions and operations not applied.';
comment on column app_public.publish_operation.payload is E'@behavior -attribute:select\nOp-specific input. Hidden from GraphQL; consumers use typed per-variant fields (e.g. PublishOperationRenameSlug.newSlug).';
comment on column app_public.publish_operation.expected_prior_state is E'@behavior -attribute:select\nWorker-internal optimistic-concurrency snapshot; for `publish_content`, the content fingerprint recorded at submit.';
comment on column app_public.publish_operation.before_tree_state is E'@behavior -attribute:select\nPre-apply snapshot of the published_tree row that this op mutated. Captured by start_applying_publish to enable a future undo path.';
comment on column app_public.publish_operation.deleted_subtree_snapshot is E'@behavior -attribute:select\nFor delete ops: serialised snapshot of the deleted subtree + each wrapped document''s published_data/metadata/data. Captured by apply_op_delete before the row is removed. Surfaced to GraphQL via the `deletedNode` computed column (root entry) and the future undo path.';
comment on column app_public.publish_operation.snapshot_document_ids is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nThe ids of the documents whose content `deleted_subtree_snapshot` holds, so a permanent delete finds the snapshots to clean.';

create unique index publish_operation_dedup_idx
  on app_public.publish_operation (publish_id, tree, target_id, operation);
create index publish_operation_publish_idx
  on app_public.publish_operation (publish_id, status);
create index publish_operation_target_idx
  on app_public.publish_operation (tree, target_id, status);
-- Audit timeline: tree ops in draft order, content ops in apply order. Each index holds
-- only its own arm's ops (250k-item collection publish: draft-order page 22 ms -> 2 ms).
create index publish_operation_applied_idx
  on app_public.publish_operation (applied_at desc, id desc)
  where status = 'applied' and (operation in ('publish_content', 'unpublish') or tree = 'collection');
create index publish_operation_drafted_idx
  on app_public.publish_operation (created_at desc, id desc)
  where status <> 'failed' and operation not in ('publish_content', 'unpublish') and tree <> 'collection';
create index publish_operation_author_idx
  on app_public.publish_operation (created_by, created_at desc, id desc)
  where status <> 'failed' and operation not in ('publish_content', 'unpublish') and tree <> 'collection';
create index publish_operation_applier_idx
  on app_public.publish_operation (applied_by, applied_at desc, id desc)
  where status = 'applied' and (operation in ('publish_content', 'unpublish') or tree = 'collection');
create index publish_operation_via_idx
  on app_public.publish_operation (created_via) where created_via is not null;
create index publish_operation_applied_via_idx
  on app_public.publish_operation (applied_via) where applied_via is not null;
create index publish_submitted_via_idx
  on app_public.publish (submitted_via) where submitted_via is not null;
-- Enum comparisons are not leakproof, so under RLS a status narrows scans only through an
-- index predicate (pending counts on the target index: 70 ms).
create index publish_operation_pending_idx
  on app_public.publish_operation (publish_id, id)
  where status = 'pending';
create index publish_operation_target_text_idx
  on app_public.publish_operation ((target_id::text));
create index publish_operation_deleted_document_idx
  on app_public.publish_operation ((expected_prior_state->>'document_id'), publish_id desc, id desc)
  where operation = 'delete';
create index publish_operation_restore_source_idx
  on app_public.publish_operation (tree, target_id, publish_id desc, id desc)
  where operation in ('add', 'delete');
create index publish_operation_document_ref_idx
  on app_public.publish_operation (document_ref) where document_ref is not null;
create index publish_operation_snapshot_documents_idx
  on app_public.publish_operation using gin (snapshot_document_ids)
  where snapshot_document_ids is not null;


alter table app_public.publish enable row level security;
alter table app_public.publish_operation enable row level security;

-- Every app role holds publish_read (writers contribute ops to the shared draft);
-- publish:read bearer clients hydrate publish events. Submitting is gated on document_publish.
create policy publish_select on app_public.publish
  for select
  using ((select app_public.has_permission('publish_read')));

create policy publish_operation_select on app_public.publish_operation
  for select
  using ((select app_public.has_permission('publish_read')));

grant select on app_public.publish to ":DB_ROLE_USER";
grant select on app_public.publish_operation to ":DB_ROLE_USER";


create table app_private.collection_publish_moved_item (
  publish_id uuid not null references app_public.publish(id) on delete cascade,
  item_id    uuid not null,
  collection text not null,
  primary key (publish_id, item_id)
);

comment on table app_private.collection_publish_moved_item is 'Live tree items whose position a publish changed without applying an operation on them or an item above them, such as the children of a parent that went live again.';

--! Included functions/publish.sql
create or replace function app_private.draft_publish_for_update(p_created_by text) returns uuid as $$
declare
  v_publish_id uuid;
begin
  -- Without a draft there is no row to lock, so parallel first edits race on the insert; the
  -- loop also covers a draft created by another session and submitted before it could be locked.
  loop
    select id into v_publish_id from app_public.publish where status = 'draft' for update;
    exit when found;
    insert into app_public.publish (status, created_by) values ('draft', p_created_by)
    on conflict ((true)) where status = 'draft' do nothing
    returning id into v_publish_id;
    exit when v_publish_id is not null;
  end loop;
  return v_publish_id;
end;
$$ language plpgsql volatile;

comment on function app_private.draft_publish_for_update(text) is 'The global draft publish, locked for the rest of the transaction; created with `p_created_by` as its author when none exists. Parallel callers all get the same draft.';

create or replace function app_private.get_or_create_current_publish() returns uuid as $$
declare
  v_user_id text := app_public.current_user_id();
begin
  if v_user_id is null then return null; end if;
  return app_private.draft_publish_for_update(v_user_id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.get_or_create_current_publish() to ":DB_ROLE_USER";


-- Supersession rules A-C (delete subsumes, add subsumes later mutations, a tree
-- delete skips the matching publish_content) are specified in docs/architecture.
-- They run here at trigger time and again in cleanup_publish_ops at submit.
-- Resolves which tree (`document` or `symbol`) a document belongs to by
-- looking it up in the two tree tables. Returns null if neither tree has a
-- row for the document; used by publish-op callers to decide which tree
-- to tag a publish_content / unpublish op with.
create or replace function app_private.tree_kind_for_document(
  p_document_id uuid
) returns app_public.publish_tree_kind
language sql stable as $$
  select case
    when exists (
      select 1 from app_public.document_tree where document_id = p_document_id
    ) then 'document'::app_public.publish_tree_kind
    when exists (
      select 1 from app_public.symbol_tree where document_id = p_document_id
    ) then 'symbol'::app_public.publish_tree_kind
    else null
  end;
$$;


create or replace function app_private.add_publish_contributor(p_publish_id uuid) returns void
language sql volatile as $$
  update app_public.publish
  set contributors = array_append(contributors, app_public.current_user_id()),
      updated_at = now()
  where id = p_publish_id
    and not (contributors @> array[app_public.current_user_id()])
$$;

comment on function app_private.add_publish_contributor(uuid) is 'Records the session user as a contributor of a publish.';


create or replace function app_private.append_to_current_publish(
  p_tree app_public.publish_tree_kind,
  p_operation app_public.publish_op_kind,
  p_target_id uuid,
  p_payload jsonb default '{}',
  p_expected_prior_state jsonb default null
) returns uuid as $$
declare
  v_publish_id uuid;
  v_has_prior_add boolean;
  v_doc_id uuid;
  v_status app_public.publish_op_status := 'pending';
  v_error_reason text;
begin
  v_publish_id := app_private.get_or_create_current_publish();
  if v_publish_id is null then return null; end if;

  if p_operation = 'delete' then
    select exists(
      select 1 from app_public.publish_operation po
      where po.publish_id = v_publish_id and po.tree = p_tree
        and po.target_id = p_target_id and po.operation = 'add'
        and po.status = 'pending'
    ) into v_has_prior_add;

    -- Rule A: skip every prior non-delete op on the same target.
    update app_public.publish_operation
    set status = 'skipped',
        error_reason = 'superseded by delete',
        updated_at = now()
    where publish_id = v_publish_id and tree = p_tree
      and target_id = p_target_id
      and operation <> 'delete'
      and status = 'pending';

    -- Rule C: a leaf tree delete (document or symbol) also skips the
    -- publish_content op on every variant of the wrapped document (different
    -- target_id, so Rule A misses them; target_id is variant.id, reachable
    -- via document_variant.document_id). Folder deletes carry no document_id,
    -- so the guard naturally excludes them.
    v_doc_id := nullif(p_expected_prior_state->>'document_id', '')::uuid;
    if v_doc_id is not null then
      update app_public.publish_operation po
      set status = 'skipped',
          error_reason = 'superseded by tree delete of wrapping node',
          updated_at = now()
      from app_public.document_variant v
      where po.publish_id = v_publish_id
        and po.operation = 'publish_content'
        and po.target_id = v.id
        and v.document_id = v_doc_id
        and po.status = 'pending';
    end if;

    -- A node can be live while its add is pending (a folder published along
    -- with its child, a restored node); its delete still has to unpublish it.
    if v_has_prior_add and not exists (
      select from app_public.published_tree where p_tree = 'document' and id = p_target_id
      union all
      select from app_public.published_symbol_tree where p_tree = 'symbol' and id = p_target_id
    ) then
      -- add+delete cancels; the deleted state, deleter and time live on the
      -- skipped add's payload for restore and the audit timeline.
      update app_public.publish_operation
      set payload = payload || coalesce(p_expected_prior_state, '{}'::jsonb)
            || jsonb_build_object('deleted_by', app_public.current_user_id(),
                 'deleted_via', app_public.current_client_id(), 'deleted_at', now()),
          updated_at = now()
      where publish_id = v_publish_id and tree = p_tree
        and target_id = p_target_id and operation = 'add';
      return v_publish_id;
    end if;
  end if;

  -- Rule D: publish_content and unpublish are mutually exclusive on the
  -- same variant. Appending one skips any pending sibling so the user can
  -- "toggle" their intent within the same draft publish.
  if p_operation in ('publish_content', 'unpublish') then
    update app_public.publish_operation
    set status = 'skipped',
        error_reason = case
          when p_operation = 'publish_content'
            then 'superseded by publish_content'
          else 'superseded by unpublish'
        end,
        updated_at = now()
    where publish_id = v_publish_id and tree = p_tree
      and target_id = p_target_id
      and operation in ('publish_content', 'unpublish')
      and operation <> p_operation
      and status = 'pending';
  end if;

  -- Rule B: when appending a mutation on a target with a pending add in the
  -- same publish, queue it as skipped; apply_op_add already publishes the
  -- live final state, so the mutation is redundant AND its
  -- expected_prior_state would compare against a transient never-published
  -- state. We still record the row (so an audit / debug user can see what
  -- was superseded) but it won't run.
  if p_operation in ('move', 'rename_slug', 'update_metadata') then
    select exists(
      select 1 from app_public.publish_operation po
      where po.publish_id = v_publish_id and po.tree = p_tree
        and po.target_id = p_target_id and po.operation = 'add'
        and po.status = 'pending'
    ) into v_has_prior_add;
    if v_has_prior_add then
      v_status := 'skipped';
      v_error_reason := 'superseded: covered by pending add for this target';
    end if;
  end if;

  insert into app_public.publish_operation
    (publish_id, tree, operation, target_id, payload, expected_prior_state,
     status, error_reason, created_by)
  values
    (v_publish_id, p_tree, p_operation, p_target_id, p_payload,
     p_expected_prior_state, v_status, v_error_reason,
     app_public.current_user_id())
  on conflict (publish_id, tree, target_id, operation)
  do update set
    payload = excluded.payload,
    -- A repeated delete (after a restore) carries the state to restore next time.
    expected_prior_state = case when p_operation = 'delete' then excluded.expected_prior_state
      else coalesce(app_public.publish_operation.expected_prior_state, excluded.expected_prior_state) end,
    status = excluded.status,
    error_reason = excluded.error_reason,
    created_by = excluded.created_by,
    created_via = excluded.created_via,
    updated_at = now();

  -- Track every editor who participated, even if dedup overrode their op.
  perform app_private.add_publish_contributor(v_publish_id);

  return v_publish_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

-- Final-pass sweep: re-applies Rules A, B, C across the whole publish in one
-- shot. Idempotent. Called by submit_publish as a safety net for sequences
-- that bypassed the per-op trigger path.
-- Nested loops stay off: a fresh publish has no statistics yet, and joining 5,000 operations
-- to themselves row by row took 6.3 s instead of 12 ms.
create or replace function app_private.cleanup_publish_ops(
  p_publish_id uuid
) returns void as $$
begin
  -- Rules A and C: a pending delete skips the target's other ops and the content op of its document.
  with deletes as materialized (
    select po.tree, po.target_id,
           nullif(po.expected_prior_state->>'document_id', '')::uuid as doc_id
    from app_public.publish_operation po
    where po.publish_id = p_publish_id
      and po.operation = 'delete'
      and po.status = 'pending'
  ), superseded as (
    select po.id
    from deletes d
    join app_public.publish_operation po on po.tree = d.tree and po.target_id = d.target_id
    where po.publish_id = p_publish_id and po.status = 'pending' and po.operation <> 'delete'
    union
    select po.id
    from deletes d
    join app_public.document_variant v on v.document_id = d.doc_id
    join app_public.publish_operation po on po.target_id = v.id
    where po.publish_id = p_publish_id and po.status = 'pending' and po.operation = 'publish_content'
  )
  update app_public.publish_operation po
  set status = 'skipped',
      error_reason = coalesce(po.error_reason, 'superseded by delete'),
      updated_at = now()
  from superseded s
  where po.id = s.id;

  -- Rule B: apply_op_add publishes the final shape, so a pending add covers the target's mutations.
  update app_public.publish_operation po
  set status = 'skipped',
      error_reason = coalesce(po.error_reason, 'superseded: covered by pending add for this target'),
      updated_at = now()
  where po.publish_id = p_publish_id
    and po.status = 'pending'
    and po.operation in ('move', 'rename_slug', 'update_metadata')
    and (po.tree, po.target_id) in (
      select a.tree, a.target_id
      from app_public.publish_operation a
      where a.publish_id = p_publish_id and a.operation = 'add' and a.status = 'pending'
    );
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public set enable_nestloop = off;

grant execute on function app_private.append_to_current_publish(app_public.publish_tree_kind, app_public.publish_op_kind, uuid, jsonb, jsonb) to ":DB_ROLE_USER";


create or replace function app_public.draft_publish() returns app_public.publish
stable
begin atomic
  select * from app_public.publish where status = 'draft' limit 1;
end;

comment on function app_public.draft_publish() is 'Returns the current global draft publish, or null if none exists. Read-only.';
grant execute on function app_public.draft_publish() to ":DB_ROLE_USER";


create or replace function app_public.latest_submitted_publish() returns app_public.publish
stable
begin atomic
  select * from app_public.publish
  where submitted_at is not null
  order by submitted_at desc
  limit 1;
end;

comment on function app_public.latest_submitted_publish() is 'The most recently submitted publish (pending/applying/applied/failed), or null.';
grant execute on function app_public.latest_submitted_publish() to ":DB_ROLE_USER";


create or replace function app_public.current_draft_publish() returns app_public.publish as $$
declare
  result app_public.publish;
  v_publish_id uuid;
begin
  perform app_private.assert_content_write();

  v_publish_id := app_private.get_or_create_current_publish();
  select * into result from app_public.publish where id = v_publish_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.current_draft_publish() is 'Returns the caller''s open draft publish, creating one if none exists.';
grant execute on function app_public.current_draft_publish() to ":DB_ROLE_USER";


create or replace function app_public.queue_variant_publish_content(
  p_variant_id uuid
) returns app_public.publish_operation as $$
declare
  v_publish_id uuid;
  v_op app_public.publish_operation;
  v_tree app_public.publish_tree_kind;
  v_document_id uuid;
begin
  perform app_private.assert_content_write();

  select document_id into v_document_id
  from app_public.document_variant where id = p_variant_id;
  if v_document_id is null then
    raise exception 'document_variant % does not exist', p_variant_id;
  end if;
  -- Orphan documents (not in either tree, typically test fixtures) default
  -- to `'document'`; real workflows always go through add_tree_node /
  -- add_symbol_node first.
  v_tree := coalesce(
    app_private.tree_kind_for_document(v_document_id),
    'document'::app_public.publish_tree_kind
  );

  v_publish_id := app_private.append_to_current_publish(
    v_tree, 'publish_content', p_variant_id, '{}'::jsonb, null
  );

  select * into v_op
  from app_public.publish_operation
  where publish_id = v_publish_id
    and tree = v_tree
    and target_id = p_variant_id
    and operation = 'publish_content';

  return v_op;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.queue_variant_publish_content(uuid) is 'Adds a publish_content op for the given document variant to the caller''s draft publish.';
grant execute on function app_public.queue_variant_publish_content(uuid) to ":DB_ROLE_USER";


create or replace function app_public.queue_variant_unpublish(
  p_variant_id uuid
) returns app_public.publish_operation as $$
declare
  v_publish_id uuid;
  v_op app_public.publish_operation;
  v_tree app_public.publish_tree_kind;
  v_document_id uuid;
begin
  perform app_private.assert_content_write();

  select document_id into v_document_id
  from app_public.document_variant where id = p_variant_id;
  if v_document_id is null then
    raise exception 'document_variant % does not exist', p_variant_id;
  end if;
  v_tree := coalesce(
    app_private.tree_kind_for_document(v_document_id),
    'document'::app_public.publish_tree_kind
  );

  v_publish_id := app_private.append_to_current_publish(
    v_tree, 'unpublish', p_variant_id, '{}'::jsonb, null
  );

  select * into v_op
  from app_public.publish_operation
  where publish_id = v_publish_id
    and tree = v_tree
    and target_id = p_variant_id
    and operation = 'unpublish';

  return v_op;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.queue_variant_unpublish(uuid) is 'Adds an unpublish op for the given document variant to the caller''s draft publish. The variant is unpublished when the draft publish is submitted. Mutually exclusive with publish_content on the same variant.';
grant execute on function app_public.queue_variant_unpublish(uuid) to ":DB_ROLE_USER";


create or replace function app_public.queue_publish_content(
  p_document_id uuid
) returns app_public.publish_operation as $$
declare
  v_variant_id uuid;
begin
  v_variant_id := app_private.baseline_variant_id(p_document_id);
  if v_variant_id is null then
    raise exception 'document % has no variants', p_document_id;
  end if;
  return app_public.queue_variant_publish_content(v_variant_id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.queue_publish_content(uuid) is 'Adds a `publish_content` op for the document''s default variant. Convenience wrapper around `queueVariantPublishContent`.';
grant execute on function app_public.queue_publish_content(uuid) to ":DB_ROLE_USER";


create or replace function app_private.assert_publisher() returns void as $$
begin
  perform app_private.assert_permission('document_publish');
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

grant execute on function app_private.assert_publisher() to ":DB_ROLE_USER";


create or replace function app_private.publish_op_selected(
  p_op_id uuid,
  p_op_ids uuid[],
  p_exclude_op_ids uuid[]
) returns boolean
language sql immutable as $$
  select (p_op_ids is null or p_op_id = any (p_op_ids))
    and p_op_id <> all (coalesce(p_exclude_op_ids, '{}'))
$$;

comment on function app_private.publish_op_selected(uuid, uuid[], uuid[]) is 'Whether a pending op is in a publish selection: in `p_op_ids` (null: every op) and not in `p_exclude_op_ids`.';


create or replace function app_public.submit_publish(
  p_publish_id uuid,
  p_comment text default null,
  p_op_ids uuid[] default null,
  p_exclude_op_ids uuid[] default null
) returns app_public.publish as $$
declare
  result app_public.publish;
  v_draft app_public.publish;
  v_pending_count int;
  v_selected_ids uuid[];
begin
  perform app_private.assert_publisher();

  select * into v_draft
  from app_public.publish
  where id = p_publish_id and status = 'draft'
  for update;

  if v_draft.id is null then
    raise exception 'Publish % is not in draft status', p_publish_id;
  end if;

  -- Safety-net sweep: re-run supersession rules across the publish before we
  -- decide what is pending. Catches any sequence the per-op trigger path missed.
  perform app_private.cleanup_publish_ops(p_publish_id);

  -- One scan: total pending, and the subset matching the requested ids.
  -- Requested ids that became skipped (or never belonged) drop out silently.
  select
    count(*),
    coalesce(array_agg(id) filter (
      where app_private.publish_op_selected(id, p_op_ids, p_exclude_op_ids)
    ), '{}')
  into v_pending_count, v_selected_ids
  from app_public.publish_operation
  where publish_id = p_publish_id and status = 'pending';

  if v_pending_count = 0 then
    raise exception 'Publish % has no pending operations to submit', p_publish_id;
  end if;

  if cardinality(v_selected_ids) = 0 then
    raise exception 'No pending operations selected to submit for publish %', p_publish_id;
  end if;

  if cardinality(v_selected_ids) = v_pending_count then
    -- Whole draft: transition it in place.
    update app_public.publish
    set status = 'pending',
        comment = coalesce(p_comment, comment),
        submitted_at = now(),
        submitted_by = app_public.current_user_id(),
        submitted_via = app_public.current_client_id(),
        updated_at = now()
    where id = p_publish_id
    returning * into result;
  else
    -- Partial: split the selected ops into a new pending publish; the
    -- unselected pending ops (and any skipped audit rows) stay in the draft so
    -- get_or_create_current_publish keeps listing them for a later submit.
    insert into app_public.publish
      (status, comment, created_by, submitted_by, submitted_via, submitted_at, contributors)
    values
      ('pending', p_comment, v_draft.created_by, app_public.current_user_id(),
       app_public.current_client_id(), now(), v_draft.contributors)
    returning * into result;

    update app_public.publish_operation
    set publish_id = result.id, updated_at = now()
    where id = any(v_selected_ids);

    perform app_private.cleanup_publish_ops(result.id);
  end if;

  -- Apply copies content as it is then; these fingerprints fail ops whose content changed after submit.
  update app_public.publish_operation
  set expected_prior_state = app_private.publish_content_fingerprint(tree, target_id)
  where publish_id = result.id and status = 'pending' and operation = 'publish_content';

  perform graphile_worker.add_job(
    'applyPublish',
    json_build_object('publishId', result.id),
    job_key := 'apply-publish:' || result.id,
    job_key_mode := 'replace',
    max_attempts := 3,
    queue_name := 'publish'
  );

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.submit_publish(uuid, text, uuid[], uuid[]) is 'Submits a draft publish for immediate apply. Selects the pending ops in `pOpIds` (null: all of them) minus `pExcludeOpIds`, so a paged client can submit everything but a few deselected ops. Submitting every pending op transitions the draft; a subset splits the selected ops into a new pending publish and leaves the rest in the draft for a later submit.';
grant execute on function app_public.submit_publish(uuid, text, uuid[], uuid[]) to ":DB_ROLE_USER";


create or replace function app_public.publishes_finished_since(p_since timestamptz)
returns setof app_public.publish stable
begin atomic
  select p.* from app_public.publish p
  where p.applied_at > p_since
  order by p.applied_at, p.id;
end;

comment on function app_public.publishes_finished_since(timestamptz) is E'@behavior +queryField:resource:list -queryField:resource:connection\nPublishes that finished, applied or failed, after `since`, oldest first: what a subscriber missed while it was disconnected.';
grant execute on function app_public.publishes_finished_since(timestamptz) to ":DB_ROLE_USER";
--! EndIncluded functions/publish.sql
--! Included functions/publish-apply.sql
create or replace function app_private.publish_submitter(p_publish_id uuid)
returns text as $$
  select coalesce(submitted_by, created_by) from app_public.publish where id = p_publish_id;
$$ language sql stable;

create or replace function app_private.publish_submitter_via(p_publish_id uuid)
returns text as $$
  select case when submitted_by is not null then submitted_via end from app_public.publish where id = p_publish_id;
$$ language sql stable;

comment on function app_private.publish_submitter_via(uuid) is 'The OAuth client the submitter of a publish acted through; null for a session someone signed in to directly and when no submitter is recorded.';

create or replace function app_private.compose_published_slug_prefix(
  p_parent_id uuid
) returns text as $$
declare
  prefix text;
begin
  if p_parent_id is null then return ''; end if;

  with recursive anc as (
    select id, parent_id, slug, node_type, 1 as depth
    from app_public.published_tree where id = p_parent_id
    union all
    select p.id, p.parent_id, p.slug, p.node_type, anc.depth + 1
    from app_public.published_tree p
    inner join anc on p.id = anc.parent_id
  )
  select coalesce(
    string_agg(slug, '/' order by depth desc)
      filter (where node_type = 'document'),
    ''
  )
  into prefix
  from anc;

  return prefix;
end;
$$ language plpgsql stable;

grant execute on function app_private.compose_published_slug_prefix(uuid) to ":DB_ROLE_USER";


create or replace function app_private.compose_published_slug_path(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.document_tree_node_type
) returns text as $$
declare
  prefix text;
begin
  if p_node_type = 'folder' then return null; end if;

  prefix := app_private.compose_published_slug_prefix(p_parent_id);

  if prefix = '' then return p_slug; end if;
  return prefix || '/' || p_slug;
end;
$$ language plpgsql stable;

grant execute on function app_private.compose_published_slug_path(uuid, text, app_public.document_tree_node_type) to ":DB_ROLE_USER";


create or replace function app_private.ensure_published_folder_ancestors(
  p_draft_id uuid
) returns void as $$
declare
  v_folder record;
begin
  -- Top-down, one row at a time: each insert reads its parent's path from the row before it.
  for v_folder in
    with recursive missing as (
      select dt.id, dt.parent_id, dt.node_type, dt.order_index, dt.name, dt.icon, 0 as depth
      from app_public.document_tree dt
      where dt.id = (
        select parent_id from app_public.document_tree where id = p_draft_id
      )
      union all
      select p.id, p.parent_id, p.node_type, p.order_index, p.name, p.icon, m.depth + 1
      from app_public.document_tree p
      inner join missing m on m.parent_id = p.id
    )
    select * from missing m
    where m.node_type = 'folder'
      and not exists (select 1 from app_public.published_tree p where p.id = m.id)
    order by m.depth desc
  loop
    insert into app_public.published_tree
      (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path,
       name, type, node_type, icon, published_at, published_by)
    select
      v_folder.id, v_folder.parent_id, null,
      coalesce(parent.path, ''::ltree) operator(public.||)
        replace(v_folder.id::text, '-', '_')::ltree,
      null, null, v_folder.order_index,
      coalesce(parent.sort_path || '/', '') || v_folder.order_index,
      v_folder.name, null, 'folder', v_folder.icon,
      now(), app_public.current_user_id()
    from (select 1) as one
    left join app_public.published_tree parent on parent.id = v_folder.parent_id
    on conflict (id) do nothing;
  end loop;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.ensure_published_folder_ancestors(uuid) to ":DB_ROLE_USER";


create or replace function app_private.recompute_published_subtree(
  p_root_id uuid
) returns void as $$
begin
  with recursive subtree as (
    select pt.id, pt.parent_id, pt.slug, pt.node_type, pt.order_index,
           coalesce(parent.path, ''::ltree) operator(public.||)
             replace(pt.id::text, '-', '_')::ltree as np,
           coalesce(parent.sort_path, '') || case when parent.sort_path is null then '' else '/' end || pt.order_index as nsp,
           case
             when pt.node_type = 'folder' then app_private.compose_published_slug_prefix(pt.parent_id)
             when app_private.compose_published_slug_prefix(pt.parent_id) = '' then pt.slug
             else app_private.compose_published_slug_prefix(pt.parent_id) || '/' || pt.slug
           end as accum
    from app_public.published_tree pt
    left join app_public.published_tree parent on parent.id = pt.parent_id
    where pt.id = p_root_id

    union all

    select c.id, c.parent_id, c.slug, c.node_type, c.order_index,
           s.np operator(public.||) replace(c.id::text, '-', '_')::ltree,
           s.nsp || '/' || c.order_index,
           case
             when c.node_type = 'folder' then s.accum
             when s.accum = '' then c.slug
             else s.accum || '/' || c.slug
           end
    from app_public.published_tree c
    inner join subtree s on c.parent_id = s.id
  )
  update app_public.published_tree pt
  set path = s.np,
      sort_path = s.nsp,
      slug_path = case when s.node_type = 'folder' then null else s.accum end,
      updated_at = now()
  from subtree s
  where pt.id = s.id
    and (pt.path, pt.sort_path, pt.slug_path)
      is distinct from (s.np, s.nsp, case when s.node_type = 'folder' then null else s.accum end);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.recompute_published_subtree(uuid) to ":DB_ROLE_USER";


create or replace function app_private.recompute_published_symbol_subtree(
  p_root_id uuid
) returns void as $$
  with recursive subtree as (
    select ps.id, concat_ws('/', parent.slug_path, ps.slug) as slug_path
    from app_public.published_symbol_tree ps
    left join app_public.published_symbol_tree parent on parent.id = ps.parent_id
    where ps.id = p_root_id
    union all
    select c.id, concat_ws('/', s.slug_path, c.slug)
    from app_public.published_symbol_tree c
    inner join subtree s on c.parent_id = s.id
  )
  update app_public.published_symbol_tree ps
  set slug_path = s.slug_path, updated_at = now()
  from subtree s
  where ps.id = s.id and ps.slug_path is distinct from s.slug_path;
$$ language sql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.upsert_published_symbol_node(
  p_id uuid
) returns void as $$
declare
  v_st app_public.symbol_tree;
begin
  select * into v_st from app_public.symbol_tree where id = p_id;
  if not found then
    raise exception 'apply_op_add: source row % not found in draft', p_id;
  end if;

  if v_st.parent_id is not null
     and not exists (select 1 from app_public.published_symbol_tree where id = v_st.parent_id) then
    perform app_private.upsert_published_symbol_node(v_st.parent_id);
  end if;

  insert into app_public.published_symbol_tree
    (id, parent_id, document_id, slug, slug_path, order_index, name, node_type, icon, published_by)
  values
    (v_st.id, v_st.parent_id, v_st.document_id, v_st.slug,
     concat_ws('/', (
       select ps.slug_path from app_public.published_symbol_tree ps where ps.id = v_st.parent_id
     ), v_st.slug),
     v_st.order_index, v_st.name, v_st.node_type, v_st.icon, app_public.current_user_id())
  on conflict (id) do update set
    parent_id = excluded.parent_id,
    document_id = excluded.document_id,
    slug = excluded.slug,
    order_index = excluded.order_index,
    name = excluded.name,
    node_type = excluded.node_type,
    icon = excluded.icon,
    published_at = now(),
    published_by = excluded.published_by,
    updated_at = now();

  perform app_private.recompute_published_symbol_subtree(v_st.id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.upsert_published_symbol_node(uuid) is 'Mirrors a draft symbol tree node, and the unpublished folders above it, into the live symbol tree; its published subtree follows a changed slug.';


create or replace function app_private.assert_live_move_acyclic(
  p_tree app_public.publish_tree_kind,
  p_node_id uuid,
  p_new_parent_id uuid
) returns void as $$
begin
  if exists (
    with recursive ancestors as (
      select p_new_parent_id as id
      union all
      select coalesce(pt.parent_id, ps.parent_id)
      from ancestors a
      left join app_public.published_tree pt on p_tree = 'document' and pt.id = a.id
      left join app_public.published_symbol_tree ps on p_tree = 'symbol' and ps.id = a.id
      where coalesce(pt.parent_id, ps.parent_id) is not null
    ) cycle id set is_cycle using trail
    select from ancestors where id = p_node_id
  ) then
    raise exception 'apply_op_move: % cannot move into its own live subtree', p_node_id;
  end if;
end;
$$ language plpgsql stable;

comment on function app_private.assert_live_move_acyclic(app_public.publish_tree_kind, uuid, uuid) is 'Raises when moving a live node under `p_new_parent_id` would make it its own ancestor, which a partial publish of the draft moves can reach.';


create or replace function app_private.take_document_offline(
  p_op app_public.publish_operation,
  p_document_id uuid
) returns void as $$
begin
  with offline as (
    update app_public.document_variant
    set published_data        = null,
        published_metadata    = null,
        published_at          = null,
        published_by          = null,
        status                = 'draft',
        updated_at            = now()
    where document_id = p_document_id
      and published_data is not null
    returning id, document_id
  )
  insert into app_public.document_publish_history
    (document_id, variant_id, publish_id, content, metadata, data, action, created_by, published_by)
  select o.document_id, o.id, p_op.publish_id,
         null, null, null, 'unpublish', p_op.created_by, app_private.publish_submitter(p_op.publish_id)
  from offline o;

  -- After the variant update: every writer locks the variant before its refs.
  perform app_private.unpublish_variant_refs(v.id)
  from app_public.document_variant v
  where v.document_id = p_document_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.take_document_offline(app_public.publish_operation, uuid) is 'Clears the published content and references of every variant of a document whose node a publish deletes, so a published-content token cannot read it by id anymore.';


create or replace function app_private.apply_symbol_tree_op(
  p_op app_public.publish_operation
) returns void as $$
declare
  v_new_parent_id uuid := nullif(p_op.payload->>'new_parent_id', '')::uuid;
  v_document_id uuid := nullif(p_op.expected_prior_state->>'document_id', '')::uuid;
  v_old_parent_id uuid;
begin
  case p_op.operation
    when 'add' then
      perform app_private.upsert_published_symbol_node(p_op.target_id);
    when 'move' then
      select parent_id into v_old_parent_id
      from app_public.published_symbol_tree where id = p_op.target_id;
      if not found then return; end if;
      if v_new_parent_id is not null
         and not exists (select 1 from app_public.published_symbol_tree where id = v_new_parent_id) then
        raise exception 'apply_op_move: new parent % not in published symbol tree', v_new_parent_id;
      end if;
      perform app_private.assert_live_move_acyclic(p_op.tree, p_op.target_id, v_new_parent_id);
      update app_public.published_symbol_tree
      set parent_id = v_new_parent_id,
          order_index = p_op.payload->>'new_order_index',
          updated_at = now()
      where id = p_op.target_id;
      if v_old_parent_id is distinct from v_new_parent_id then
        perform app_private.recompute_published_symbol_subtree(p_op.target_id);
      end if;
    when 'rename_slug' then
      update app_public.published_symbol_tree
      set slug = p_op.payload->>'new_slug', updated_at = now()
      where id = p_op.target_id;
      perform app_private.recompute_published_symbol_subtree(p_op.target_id);
    when 'update_metadata' then
      update app_public.published_symbol_tree
      set name = coalesce(p_op.payload->>'name', name),
          icon = case when p_op.payload ? 'icon' then p_op.payload->>'icon' else icon end,
          updated_at = now()
      where id = p_op.target_id;
    when 'delete' then
      delete from app_public.published_symbol_tree where id = p_op.target_id;
      if v_document_id is null then return; end if;
      perform app_private.take_document_offline(p_op, v_document_id);
      perform app_private.cascade_published_delete(
        p_op.tree, p_op.target_id, v_document_id, p_op.publish_id
      );
    else
      raise exception 'Unknown op: %', p_op.operation;
  end case;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.apply_symbol_tree_op(app_public.publish_operation) is 'Applies one symbol tree operation to the live symbol tree; slug paths below the node are recomputed only when a rename or a parent change can move them.';


create or replace function app_private.apply_op_add(
  p_op app_public.publish_operation
) returns void as $$
declare
  v_dt app_public.document_tree;
  v_path ltree;
  v_sort_path text collate "C";
  v_slug_path text;
begin
  select * into v_dt from app_public.document_tree where id = p_op.target_id;
  if v_dt.id is null then
    raise exception 'apply_op_add: source row % not found in draft', p_op.target_id;
  end if;

  if v_dt.parent_id is not null then
    perform app_private.ensure_published_folder_ancestors(v_dt.id);
  end if;

  v_path := coalesce(
    (select path from app_public.published_tree where id = v_dt.parent_id),
    ''::ltree
  ) operator(public.||) replace(v_dt.id::text, '-', '_')::ltree;
  v_sort_path := coalesce(
    (select sort_path from app_public.published_tree where id = v_dt.parent_id),
    ''
  ) || case when v_dt.parent_id is null then '' else '/' end || v_dt.order_index;
  v_slug_path := app_private.compose_published_slug_path(
    v_dt.parent_id, v_dt.slug, v_dt.node_type
  );

  insert into app_public.published_tree
    (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path,
     name, type, node_type, icon, published_at, published_by)
  values
    (v_dt.id, v_dt.parent_id, v_dt.document_id, v_path, v_dt.slug, v_slug_path,
     v_dt.order_index, v_sort_path, v_dt.name, v_dt.type, v_dt.node_type, v_dt.icon,
     now(), app_public.current_user_id())
  on conflict (id) do update set
    parent_id = excluded.parent_id,
    document_id = excluded.document_id,
    path = excluded.path,
    slug = excluded.slug,
    slug_path = excluded.slug_path,
    order_index = excluded.order_index,
    sort_path = excluded.sort_path,
    name = excluded.name,
    type = excluded.type,
    node_type = excluded.node_type,
    icon = excluded.icon,
    published_at = excluded.published_at,
    published_by = excluded.published_by,
    updated_at = now();
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_op_move(
  p_op app_public.publish_operation
) returns void as $$
declare
  v_new_parent_id uuid := nullif(p_op.payload->>'new_parent_id', '')::uuid;
  v_new_order_index text := p_op.payload->>'new_order_index';
  v_id_label text := replace(p_op.target_id::text, '-', '_');
  v_new_parent_path ltree;
  v_new_parent_sort_path text collate "C";
  v_new_path ltree;
  v_new_sort_path text collate "C";
begin
  if not exists (select 1 from app_public.published_tree where id = p_op.target_id) then
    return;
  end if;

  if v_new_parent_id is not null then
    if not exists (select 1 from app_public.published_tree where id = v_new_parent_id) then
      raise exception 'apply_op_move: new parent % not in published tree', v_new_parent_id;
    end if;
    perform app_private.assert_live_move_acyclic(p_op.tree, p_op.target_id, v_new_parent_id);
    select path, sort_path
    into v_new_parent_path, v_new_parent_sort_path
    from app_public.published_tree where id = v_new_parent_id;
    v_new_path := v_new_parent_path operator(public.||) v_id_label::ltree;
    v_new_sort_path := v_new_parent_sort_path || '/' || v_new_order_index;
  else
    v_new_path := v_id_label::ltree;
    v_new_sort_path := v_new_order_index;
  end if;

  update app_public.published_tree
  set parent_id = v_new_parent_id,
      order_index = v_new_order_index,
      path = v_new_path,
      sort_path = v_new_sort_path,
      updated_at = now()
  where id = p_op.target_id;

  perform app_private.recompute_published_subtree(p_op.target_id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_op_rename_slug(
  p_op app_public.publish_operation
) returns void as $$
declare
  v_new_slug text := p_op.payload->>'new_slug';
begin
  if not exists (select 1 from app_public.published_tree where id = p_op.target_id) then
    return;
  end if;

  update app_public.published_tree
  set slug = v_new_slug, updated_at = now()
  where id = p_op.target_id;

  perform app_private.recompute_published_subtree(p_op.target_id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_op_update_metadata(
  p_op app_public.publish_operation
) returns void as $$
begin
  if not exists (select 1 from app_public.published_tree where id = p_op.target_id) then
    return;
  end if;

  update app_public.published_tree
  set name = coalesce(p_op.payload->>'name', name),
      type = case when p_op.payload ? 'type' then p_op.payload->>'type' else type end,
      icon = case when p_op.payload ? 'icon' then p_op.payload->>'icon' else icon end,
      updated_at = now()
  where id = p_op.target_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


-- Serialises a published_tree subtree (rooted at p_root_id) + each wrapped
-- document's default-variant published_data/metadata/data into a single jsonb
-- array. Bytea columns are base64-encoded (jsonb can't carry raw binary); the
-- undo path will decode with `decode(value, 'base64')` on the way back in.
create or replace function app_private.snapshot_published_subtree(
  p_root_id uuid
) returns jsonb as $$
declare
  v_root_path ltree;
begin
  select path into v_root_path
  from app_public.published_tree where id = p_root_id;
  if v_root_path is null then return null; end if;

  return (
    select jsonb_agg(
      jsonb_build_object(
        'tree_row', to_jsonb(pt.*),
        'document', case when pt.document_id is not null then (
          select jsonb_build_object(
            'id',                 d.id,
            'published_data',     v.published_data,
            'published_metadata', v.published_metadata,
            'data_b64',           encode(v.data, 'base64')
          )
          from app_public.document d
          join app_public.document_variant v
            on v.id = app_private.baseline_variant_id(d.id)
          where d.id = pt.document_id
        ) end
      )
      order by pt.path
    )
    from app_public.published_tree pt
    where pt.path operator(public.<@) v_root_path
  );
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_op_delete(
  p_op app_public.publish_operation
) returns void as $$
declare
  v_document_id uuid := nullif(p_op.expected_prior_state->>'document_id', '')::uuid;
  v_snapshot jsonb;
begin
  -- Snapshot is_null guard makes this idempotent under worker retry of a
  -- partially-applied delete (we'd otherwise overwrite a good snapshot with
  -- null after the row is already gone).
  if p_op.deleted_subtree_snapshot is null then
    v_snapshot := app_private.snapshot_published_subtree(p_op.target_id);
    if v_snapshot is not null then
      update app_public.publish_operation
      set deleted_subtree_snapshot = v_snapshot
      where id = p_op.id;
    end if;
  end if;

  delete from app_public.published_tree where id = p_op.target_id;

  if v_document_id is not null
     and not exists (select 1 from app_public.published_tree where document_id = v_document_id) then
    perform app_private.take_document_offline(p_op, v_document_id);
  end if;

  perform app_private.cascade_published_delete(
    p_op.tree, p_op.target_id, v_document_id, p_op.publish_id
  );
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


-- Called by apply_op_delete after a published_tree row is removed. Skips
-- pending ops on the same tree+target in OTHER publishes (pending / applying),
-- plus the wrapped document's publish_content. Stops the carry loop dead: an
-- op marked 'skipped' is terminal (carry-on-failure filters where status =
-- 'failed').
create or replace function app_private.cascade_published_delete(
  p_tree app_public.publish_tree_kind,
  p_target_id uuid,
  p_document_id uuid,
  p_source_publish_id uuid
) returns void as $$
begin
  -- Two separate UPDATEs (rather than one with an OR predicate) so each
  -- can use publish_operation_target_idx (tree, target_id, status) cleanly;
  -- the OR-form would force a seq-scan for the publish_content branch
  -- because it doesn't filter on tree.
  update app_public.publish_operation po
  set status = 'skipped',
      error_reason = 'superseded: target deleted by another publish',
      updated_at = now()
  from app_public.publish p
  where po.publish_id = p.id
    and po.publish_id <> p_source_publish_id
    and p.status in ('pending', 'applying')
    and po.status = 'pending'
    and po.tree = p_tree
    and po.target_id = p_target_id
    and po.operation <> 'delete';

  if p_document_id is not null then
    -- A variant's publish_content op carries the variant's tree kind
    -- (tree_kind_for_document, see document_variant_data_publish_op_trigger),
    -- so a symbol variant's op is tagged 'symbol', not 'document'. Listing
    -- both enum values (rather than dropping the predicate) still lets the
    -- planner use publish_operation_target_idx (tree, target_id, status) via
    -- two equality probes instead of a seq scan.
    update app_public.publish_operation po
    set status = 'skipped',
        error_reason = 'superseded: target deleted by another publish',
        updated_at = now()
    from app_public.publish p, app_public.document_variant v
    where po.publish_id = p.id
      and po.publish_id <> p_source_publish_id
      and p.status in ('pending', 'applying')
      and po.status = 'pending'
      and po.tree in ('document', 'symbol')
      and po.operation = 'publish_content'
      and po.target_id = v.id
      and v.document_id = p_document_id;
  end if;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.check_op_prior_state(
  p_op app_public.publish_operation
) returns boolean as $$
declare
  v_expected jsonb := p_op.expected_prior_state;
  v_live record;
begin
  if v_expected is null or p_op.operation not in ('rename_slug', 'move') then return true; end if;

  select slug, parent_id into v_live
  from app_public.published_tree where id = p_op.target_id and p_op.tree <> 'symbol'
  union all
  select slug, parent_id
  from app_public.published_symbol_tree where id = p_op.target_id and p_op.tree = 'symbol';
  if not found then return true; end if;

  if p_op.operation = 'rename_slug' then
    return v_live.slug is null or v_live.slug is not distinct from (v_expected->>'slug');
  end if;
  return v_live.parent_id is not distinct from nullif(v_expected->>'parent_id', '')::uuid;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_tree_op(p_op_id uuid) returns void as $$
declare
  v_op app_public.publish_operation;
begin
  select * into v_op from app_public.publish_operation where id = p_op_id;
  if v_op is null then return; end if;
  if v_op.status <> 'pending' then return; end if;
  if v_op.operation = 'publish_content' then return; end if;

  if not app_private.check_op_prior_state(v_op) then
    update app_public.publish_operation
    set status = 'failed',
        error_reason = 'Optimistic version check failed: target state has changed since op was recorded',
        applied_at = now(),
        updated_at = now()
    where id = v_op.id;
    return;
  end if;

  begin
    if v_op.tree = 'symbol' then
      perform app_private.apply_symbol_tree_op(v_op);
    else
      case v_op.operation
        when 'add'             then perform app_private.apply_op_add(v_op);
        when 'move'            then perform app_private.apply_op_move(v_op);
        when 'rename_slug'     then perform app_private.apply_op_rename_slug(v_op);
        when 'update_metadata' then perform app_private.apply_op_update_metadata(v_op);
        when 'delete'          then perform app_private.apply_op_delete(v_op);
        else raise exception 'Unknown op: %', v_op.operation;
      end case;
    end if;

    update app_public.publish_operation
    set status = 'applied', applied_at = now(), applied_by = app_private.publish_submitter(v_op.publish_id),
        applied_via = app_private.publish_submitter_via(v_op.publish_id), updated_at = now()
    where id = v_op.id;
  exception when others then
    update app_public.publish_operation
    set status = 'failed',
        error_reason = sqlerrm,
        applied_at = now(),
        updated_at = now()
    where id = v_op.id;
  end;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.apply_tree_op(uuid) to ":DB_ROLE_USER";


create or replace function app_private.apply_tree_ops(p_publish_id uuid) returns void as $$
declare
  v_op_ids uuid[] := array(
    select id from app_private.list_pending_publish_ops(p_publish_id)
    where operation not in ('publish_content', 'unpublish')
  );
  v_op_id uuid;
begin
  perform app_private.lock_tree('app_public.published_tree');
  begin
    set constraints app_public.published_tree_slug_path_unique,
      app_public.published_symbol_tree_slug_path_unique deferred;
    foreach v_op_id in array v_op_ids loop
      perform app_private.apply_tree_op(v_op_id);
    end loop;
    set constraints app_public.published_tree_slug_path_unique,
      app_public.published_symbol_tree_slug_path_unique immediate;
  exception when unique_violation then
    set constraints app_public.published_tree_slug_path_unique,
      app_public.published_symbol_tree_slug_path_unique immediate;
    foreach v_op_id in array v_op_ids loop
      perform app_private.apply_tree_op(v_op_id);
    end loop;
  end;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.apply_tree_ops(uuid) is 'Applies every pending tree op of a publish together, checking URL uniqueness only for the final state (see `published_tree_slug_path_unique`). When that state still collides, the batch is rolled back and the ops apply one by one, so only the op that breaks uniqueness fails.';

grant execute on function app_private.apply_tree_ops(uuid) to ":DB_ROLE_USER";


create or replace function app_private.list_pending_publish_ops(
  p_publish_id uuid
) returns setof app_public.publish_operation as $$
  select * from app_public.publish_operation
  where publish_id = p_publish_id and status = 'pending' and tree <> 'collection'
  order by
    case operation
      when 'add'             then 1
      when 'move'            then 2
      when 'rename_slug'     then 2
      when 'update_metadata' then 2
      when 'publish_content' then 3
      when 'unpublish'       then 3
      when 'delete'          then 4
    end,
    -- `id` is uuidv7 so per-row insertion order is stable;
    -- `created_at` collides because now() is constant within a transaction.
    id;
$$ language sql stable security definer set search_path = pg_catalog, public;

grant execute on function app_private.list_pending_publish_ops(uuid) to ":DB_ROLE_USER";


create or replace function app_private.start_applying_publish(
  p_publish_id uuid
) returns app_public.publish as $$
declare
  result app_public.publish;
begin
  -- Accepts 'pending' (first call) AND 'applying' (worker retry after crash).
  -- The per-op apply functions are idempotent so re-running is safe.
  update app_public.publish
  set status = 'applying', updated_at = now()
  where id = p_publish_id and status in ('pending', 'applying')
  returning * into result;

  if result.id is null then
    return result;
  end if;

  -- Capture each tree-mutation op's pre-apply live row so a future undo can
  -- restore the actual prior parent/order/slug/name/type. Fills nulls only, so
  -- retries after a partial apply keep the pre-apply state.
  update app_public.publish_operation op
  set before_tree_state = jsonb_build_object(
    'parent_id',   live.parent_id,
    'order_index', live.order_index,
    'slug',        live.slug,
    'slug_path',   live.slug_path,
    'name',        live.name,
    'type',        live.type,
    'icon',        live.icon,
    'node_type',   live.node_type,
    'document_id', live.document_id
  )
  from (
    select 'document'::app_public.publish_tree_kind as tree, id, parent_id, order_index,
           slug, slug_path, name, type, icon, node_type::text, document_id
    from app_public.published_tree
    union all
    select 'symbol'::app_public.publish_tree_kind, id, parent_id, order_index,
           slug, slug_path, name, null::text, icon, node_type::text, document_id
    from app_public.published_symbol_tree
  ) live
  where op.publish_id = p_publish_id
    and op.operation in ('move', 'rename_slug', 'update_metadata', 'delete')
    and op.before_tree_state is null
    and live.tree = op.tree
    and live.id = op.target_id;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.start_applying_publish(uuid) to ":DB_ROLE_USER";


create or replace function app_private.finish_publish(
  p_publish_id uuid
) returns app_public.publish as $$
declare
  result app_public.publish;
  v_failed_count int;
  v_existing app_public.publish;
begin
  -- Idempotent: if already terminal, return the row as-is.
  select * into v_existing from app_public.publish where id = p_publish_id;
  if v_existing.id is null then return result; end if;
  if v_existing.status in ('applied', 'failed') then return v_existing; end if;

  select count(*) into v_failed_count
  from app_public.publish_operation
  where publish_id = p_publish_id and status = 'failed';

  update app_public.publish
  set status = (case when v_failed_count > 0 then 'failed' else 'applied' end)::app_public.publish_status,
      applied_at = now(),
      error_reason = case when v_failed_count > 0
        then v_failed_count || ' op(s) failed' else null end,
      updated_at = now()
  where id = p_publish_id and status = 'applying'
  returning * into result;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.finish_publish(uuid) to ":DB_ROLE_USER";


create or replace function app_private.mark_op_applied(
  p_op_id uuid
) returns void as $$
  update app_public.publish_operation
  set status = 'applied', applied_at = now(), applied_by = app_private.publish_submitter(publish_id),
      applied_via = app_private.publish_submitter_via(publish_id), updated_at = now()
  where id = p_op_id;
$$ language sql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.mark_op_applied(uuid) to ":DB_ROLE_USER";


create or replace function app_private.mark_op_failed(
  p_op_id uuid, p_reason text
) returns void as $$
  update app_public.publish_operation
  set status = 'failed', applied_at = now(), error_reason = p_reason, updated_at = now()
  where id = p_op_id;
$$ language sql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.mark_op_failed(uuid, text) to ":DB_ROLE_USER";


create or replace function app_private.upsert_published_tree_for_document(
  p_document_id uuid
) returns void as $$
declare
  v_tree_row record;
begin
  for v_tree_row in
    select * from app_public.document_tree where document_id = p_document_id
  loop
    if v_tree_row.parent_id is not null then
      perform app_private.ensure_published_folder_ancestors(v_tree_row.id);
    end if;

    insert into app_public.published_tree
      (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path,
       name, type, node_type, icon, published_at, published_by)
    values
      (v_tree_row.id,
       v_tree_row.parent_id,
       v_tree_row.document_id,
       coalesce(
         (select path from app_public.published_tree where id = v_tree_row.parent_id),
         ''::ltree
       ) operator(public.||) replace(v_tree_row.id::text, '-', '_')::ltree,
       v_tree_row.slug,
       app_private.compose_published_slug_path(v_tree_row.parent_id, v_tree_row.slug, v_tree_row.node_type),
       v_tree_row.order_index,
       coalesce(
         (select sort_path from app_public.published_tree where id = v_tree_row.parent_id),
         ''
       ) || case when v_tree_row.parent_id is null then '' else '/' end || v_tree_row.order_index,
       v_tree_row.name, v_tree_row.type, v_tree_row.node_type, v_tree_row.icon,
       now(), app_public.current_user_id())
    on conflict (id) do update set
      parent_id = excluded.parent_id,
      document_id = excluded.document_id,
      path = excluded.path,
      slug = excluded.slug,
      slug_path = excluded.slug_path,
      order_index = excluded.order_index,
      sort_path = excluded.sort_path,
      name = excluded.name,
      type = excluded.type,
      node_type = excluded.node_type,
      icon = excluded.icon,
      published_at = excluded.published_at,
      published_by = excluded.published_by,
      updated_at = now();
    -- A changed slug moves the URLs of the page's published children too.
    perform app_private.recompute_published_subtree(v_tree_row.id);
  end loop;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.upsert_published_tree_for_document(uuid) to ":DB_ROLE_USER";


create or replace function app_private.upsert_published_symbol_for_document(
  p_document_id uuid
) returns void as $$
  select app_private.upsert_published_symbol_node(st.id)
  from app_public.symbol_tree st
  where st.document_id = p_document_id;
$$ language sql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_publish_content(
  p_op_id uuid
) returns void as $$
declare
  v_op        app_public.publish_operation;
  v_variant   app_public.document_variant;
  v_content   jsonb;
  v_metadata  jsonb;
  v_ref_kinds app_public.reference_kind[];
  v_ref_ids   uuid[];
  v_data      bytea;
  v_publisher text;
  v_skip_reason text;
begin
  select * into v_op from app_public.publish_operation where id = p_op_id;
  if v_op is null then return; end if;
  if v_op.status <> 'pending' then return; end if;
  if v_op.operation <> 'publish_content' then return; end if;

  begin
    select * into v_variant
    from app_public.document_variant
    where id = v_op.target_id
    for update;
    -- Skip rather than fail so the carry-on-failure trigger doesn't keep
    -- re-materialising the op into new drafts forever; a skipped op is the
    -- terminal state. A never-synced variant queues its own op on first sync.
    v_skip_reason := case
      when v_variant is null then 'superseded: target deleted by another publish'
      when v_variant.current_content is null then 'nothing to publish: variant never synced'
    end;
    if v_skip_reason is not null then
      update app_public.publish_operation
      set status = 'skipped', error_reason = v_skip_reason,
          applied_at = now(), updated_at = now()
      where id = v_op.id;
      return;
    end if;
    if v_op.expected_prior_state is not null and v_op.expected_prior_state
       is distinct from app_private.publish_content_fingerprint(v_op.tree, v_op.target_id) then
      perform app_private.mark_op_failed(v_op.id, 'Changed after the publish was submitted');
      return;
    end if;

    v_content  := v_variant.current_content;
    v_metadata := v_variant.current_metadata;
    v_data     := v_variant.data;

    v_publisher := app_private.publish_submitter(v_op.publish_id);

    update app_public.document_variant
    set published_data         = v_content,
        published_metadata     = v_metadata,
        published_at           = now(),
        published_by           = v_publisher,
        status                 = 'published'
    where id = v_variant.id;

    perform app_private.publish_variant_refs(v_variant.id);

    select coalesce(array_agg(r.kind), '{}'),
           coalesce(array_agg(coalesce(r.asset_id, r.document_id, r.item_id)), '{}')
    into v_ref_kinds, v_ref_ids
    from app_public.content_ref r
    where r.variant_id = v_variant.id and r.in_published;

    insert into app_public.document_publish_history
      (document_id, variant_id, publish_id, content, metadata, data, ref_kinds, ref_ids, action, created_by, published_by)
    values (v_variant.document_id, v_variant.id, v_op.publish_id, v_content, v_metadata, v_data, v_ref_kinds, v_ref_ids, 'publish', v_op.created_by, v_publisher);

    update app_public.publish_operation
    set status = 'applied', applied_at = now(), applied_by = v_publisher,
        applied_via = app_private.publish_submitter_via(v_op.publish_id), updated_at = now()
    where id = v_op.id;
  exception when others then
    update app_public.publish_operation
    set status = 'failed', error_reason = sqlerrm,
        applied_at = now(), updated_at = now()
    where id = v_op.id;
  end;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.apply_publish_content(uuid) to ":DB_ROLE_USER";


create or replace function app_private.apply_unpublish(p_op_id uuid)
returns void as $$
declare
  v_op        app_public.publish_operation;
  v_variant   app_public.document_variant;
  v_publisher text;
begin
  select * into v_op from app_public.publish_operation where id = p_op_id;
  if v_op is null then return; end if;
  if v_op.status <> 'pending' then return; end if;
  if v_op.operation <> 'unpublish' then return; end if;

  begin
    select * into v_variant
    from app_public.document_variant
    where id = v_op.target_id
    for update;
    if v_variant is null then
      update app_public.publish_operation
      set status = 'skipped',
          error_reason = 'superseded: target deleted by another publish',
          applied_at = now(), updated_at = now()
      where id = v_op.id;
      return;
    end if;

    v_publisher := app_private.publish_submitter(v_op.publish_id);

    perform app_private.unpublish_variant_refs(v_variant.id);

    update app_public.document_variant
    set published_data         = null,
        published_metadata     = null,
        published_at           = null,
        published_by           = null,
        status                 = 'draft',
        updated_at             = now()
    where id = v_variant.id;

    if v_variant.published_data is not null then
      insert into app_public.document_publish_history
        (document_id, variant_id, publish_id, content, metadata, data, action, created_by, published_by)
      values (v_variant.document_id, v_variant.id, v_op.publish_id,
              null, null, null, 'unpublish', v_op.created_by, v_publisher);
    end if;

    update app_public.publish_operation
    set status = 'applied', applied_at = now(), applied_by = v_publisher,
        applied_via = app_private.publish_submitter_via(v_op.publish_id), updated_at = now()
    where id = v_op.id;
  exception when others then
    update app_public.publish_operation
    set status = 'failed', error_reason = sqlerrm,
        applied_at = now(), updated_at = now()
    where id = v_op.id;
  end;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.apply_unpublish(uuid) to ":DB_ROLE_USER";


create or replace function app_private.apply_publish_op(p_op_id uuid)
returns void as $$
declare
  v_operation app_public.publish_op_kind := (select operation from app_public.publish_operation where id = p_op_id);
begin
  case v_operation
    when 'publish_content' then perform app_private.apply_publish_content(p_op_id);
    when 'unpublish' then perform app_private.apply_unpublish(p_op_id);
    else perform app_private.apply_tree_op(p_op_id);
  end case;
  update app_public.publish_operation
  set status = 'failed', error_reason = 'Was not applied', applied_at = now(), updated_at = now()
  where id = p_op_id and status = 'pending';
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.apply_publish_op(uuid) is 'Applies one pending document or symbol operation; an operation that fails or stays pending is marked failed.';

grant execute on function app_private.apply_publish_op(uuid) to ":DB_ROLE_USER";


-- Each op's exception block is a subtransaction, and a transaction with more than 64 of them
-- overflows the subxid cache, slowing every other session's snapshots: callers pass fewer ids.
-- 12k content ops: 23.7 s at one op per round trip and commit, 11.7 s in chunks of 50.
create or replace function app_private.apply_publish_ops(p_op_ids uuid[])
returns void as $$
declare
  v_id uuid;
begin
  foreach v_id in array p_op_ids loop
    perform app_private.apply_publish_op(v_id);
  end loop;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.apply_publish_ops(uuid[]) is 'Applies the given pending operations in order, in one transaction.';

grant execute on function app_private.apply_publish_ops(uuid[]) to ":DB_ROLE_USER";


create or replace function app_private.write_publish_audit(p_publish_id uuid)
returns uuid as $$
declare
  v_audit_id uuid := uuidv7();
  v_pub app_public.publish;
  v_existing_audit_id uuid;
begin
  -- Idempotent: if an audit row already exists for this publish (e.g. worker
  -- retried after a crash mid-write), reuse it instead of creating a second.
  select audit_id into v_existing_audit_id
  from app_public.audit_publish_detail
  where publish_id = p_publish_id;
  if v_existing_audit_id is not null then
    return v_existing_audit_id;
  end if;

  select * into v_pub from app_public.publish where id = p_publish_id;
  if v_pub.id is null then
    return null;
  end if;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id, client_id)
  values (v_audit_id,
          case when v_pub.status = 'failed' then 'PUBLISH_FAILED' else 'PUBLISH_APPLIED' end::app_public.audit_action,
          'publish', p_publish_id, app_private.publish_submitter(p_publish_id),
          app_private.publish_submitter_via(p_publish_id));

  insert into app_public.audit_publish_detail
    (audit_id, publish_id, comment, contributors,
     op_count, applied_count, failed_count, skipped_count,
     affected_docs, tree_changes)
  select v_audit_id, p_publish_id, v_pub.comment, v_pub.contributors,
         count(*),
         count(*) filter (where po.status = 'applied'),
         count(*) filter (where po.status = 'failed'),
         count(*) filter (where po.status = 'skipped'),
         coalesce(array_agg(distinct coalesce(v.document_id, po.target_id))
           filter (where op.detailed and (op.content or po.tree = 'document')), '{}'),
         jsonb_build_object(
           'add',            coalesce(jsonb_agg(op.change order by po.id) filter (where op.detailed and po.operation = 'add'), '[]'),
           'move',           coalesce(jsonb_agg(op.change order by po.id) filter (where op.detailed and po.operation = 'move'), '[]'),
           'renameSlug',     coalesce(jsonb_agg(op.change order by po.id) filter (where op.detailed and po.operation = 'rename_slug'), '[]'),
           'updateMetadata', coalesce(jsonb_agg(op.change order by po.id) filter (where op.detailed and po.operation = 'update_metadata'), '[]'),
           'delete',         coalesce(jsonb_agg(op.change order by po.id) filter (where op.detailed and po.operation = 'delete'), '[]'))
  from app_public.publish_operation po
  cross join lateral (
    select po.status = 'applied' and po.tree <> 'collection' as detailed,
           po.operation in ('publish_content', 'unpublish') as content,
           jsonb_strip_nulls(jsonb_build_object(
             'targetId', po.target_id, 'tree', po.tree,
             'newSlug', case when po.operation = 'rename_slug' then po.payload->>'new_slug' end)) as change
  ) op
  left join app_public.document_variant v on op.detailed and op.content and v.id = po.target_id
  where po.publish_id = p_publish_id
  on conflict (publish_id) where publish_id is not null do nothing;

  perform app_private.record_publish_changes(v_audit_id, p_publish_id);

  return v_audit_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.write_publish_audit(uuid) is 'Writes the audit row of a finished publish from its operations: counts, tree changes and one change row per variant and item that went live or offline.';

grant execute on function app_private.write_publish_audit(uuid) to ":DB_ROLE_USER";
--! EndIncluded functions/publish-apply.sql
--! Included functions/publish-triggers.sql
create or replace function app_private.document_tree_publish_op_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
declare
  v_tree constant app_public.publish_tree_kind := 'document';
  v_user_id text := app_public.current_user_id();
  v_baseline_variant_id uuid;
begin
  if v_user_id is null then return coalesce(NEW, OLD); end if;

  if TG_OP = 'INSERT' then
    perform app_private.append_to_current_publish(
      v_tree, 'add', NEW.id,
      jsonb_build_object(
        'parent_id', NEW.parent_id,
        'slug', NEW.slug,
        'name', NEW.name,
        'type', NEW.type,
        'node_type', NEW.node_type,
        'order_index', NEW.order_index,
        'document_id', NEW.document_id
      )
    );
    -- New document nodes need their content published too; queue against
    -- the baseline variant (target_id semantics: publish_content target = variant.id).
    -- A never-synced variant queues it from the room sync instead (content_hash null->hash).
    if NEW.node_type = 'document' and NEW.document_id is not null then
      -- Waits for an in-flight first room sync, whose trigger cannot see this uncommitted node.
      -- A restored page whose content was unpublished before the deletion stays offline.
      select case when current_content is not null and not app_private.is_unpublished(id) then id end
      into v_baseline_variant_id
      from app_public.document_variant
      where id = app_private.baseline_variant_id(NEW.document_id)
      for share;
      if v_baseline_variant_id is not null then
        perform app_private.append_to_current_publish(
          v_tree, 'publish_content', v_baseline_variant_id, '{}'::jsonb, null
        );
      end if;
    end if;
    return NEW;
  end if;

  if TG_OP = 'DELETE' then
    -- `document_id` enables Rule C in append_to_current_publish (cascade-skip
    -- the matching publish_content op, which has a different target_id).
    -- `name` carries through for publish_operation_deleted_node fallback when
    -- the page was never published (deleted_subtree_snapshot stays null).
    -- The full final row (incl. order_index/type) is captured so the add+delete
    -- cancel path can fold it onto the skipped add op for restore.
    perform app_private.append_to_current_publish(
      v_tree, 'delete', OLD.id, '{}'::jsonb,
      jsonb_build_object(
        'slug', OLD.slug,
        'slug_path', OLD.slug_path,
        'name', OLD.name,
        'parent_id', OLD.parent_id,
        'node_type', OLD.node_type,
        'document_id', OLD.document_id,
        'order_index', OLD.order_index,
        'type', OLD.type,
        'icon', OLD.icon
      )
    );
    return OLD;
  end if;

  if OLD.parent_id is distinct from NEW.parent_id
     or OLD.order_index is distinct from NEW.order_index then
    perform app_private.append_to_current_publish(
      v_tree, 'move', NEW.id,
      jsonb_build_object(
        'new_parent_id', NEW.parent_id,
        'new_order_index', NEW.order_index
      ),
      jsonb_build_object(
        'parent_id', OLD.parent_id,
        'order_index', OLD.order_index
      )
    );
  end if;

  if OLD.slug is distinct from NEW.slug and NEW.node_type = 'document' then
    perform app_private.append_to_current_publish(
      v_tree, 'rename_slug', NEW.id,
      jsonb_build_object('new_slug', NEW.slug),
      jsonb_build_object('slug', OLD.slug)
    );
  end if;

  if OLD.name is distinct from NEW.name or OLD.type is distinct from NEW.type
     or OLD.icon is distinct from NEW.icon then
    perform app_private.append_to_current_publish(
      v_tree, 'update_metadata', NEW.id,
      jsonb_build_object('name', NEW.name, 'type', NEW.type, 'icon', NEW.icon),
      jsonb_build_object('name', OLD.name, 'type', OLD.type, 'icon', OLD.icon)
    );
  end if;

  return NEW;
end;
$$;

create or replace function app_private.tg__lock_draft_publish() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
begin
  perform app_private.get_or_create_current_publish();
  return null;
end;
$$;

-- Covers writes that skip lock_tree, such as name and metadata updates.
create or replace trigger _000_lock_draft_publish
  before insert or update or delete on app_public.document_tree
  for each statement execute function app_private.tg__lock_draft_publish();

create or replace trigger document_tree_publish_op
  after insert or update or delete on app_public.document_tree
  for each row execute function app_private.document_tree_publish_op_trigger();


create or replace function app_private.document_variant_data_publish_op_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
declare
  v_user_id text := app_public.current_user_id();
  v_tree app_public.publish_tree_kind;
begin
  if v_user_id is null then return NEW; end if;
  -- `content_hash` only changes when the static content semantically changed
  -- (the persistence layer skips updating it on no-op sync / debounce / GC
  -- writes). Bytea churn on `data` is intentionally ignored.
  if NEW.content_hash is not distinct from OLD.content_hash then
    return NEW;
  end if;
  v_tree := app_private.tree_kind_for_document(NEW.document_id);
  if v_tree is null then
    return NEW;
  end if;

  perform app_private.append_to_current_publish(
    v_tree, 'publish_content', NEW.id, '{}'::jsonb, null
  );

  return NEW;
end;
$$;

create or replace trigger document_variant_data_publish_op
  after update of content_hash on app_public.document_variant
  for each row execute function app_private.document_variant_data_publish_op_trigger();


create or replace function app_private.symbol_tree_publish_op_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
declare
  v_tree constant app_public.publish_tree_kind := 'symbol';
  v_user_id text := app_public.current_user_id();
begin
  if v_user_id is null then return coalesce(NEW, OLD); end if;

  if TG_OP = 'INSERT' then
    perform app_private.append_to_current_publish(
      v_tree, 'add', NEW.id,
      jsonb_build_object(
        'parent_id', NEW.parent_id,
        'slug', NEW.slug,
        'node_type', NEW.node_type,
        'order_index', NEW.order_index,
        'document_id', NEW.document_id,
        'name', NEW.name
      )
    );
    -- Symbols queue publish_content from the room sync (content_hash null->hash),
    -- not here: current_content is empty until then and apply would fail "never synced".
    return NEW;
  end if;

  if TG_OP = 'DELETE' then
    -- `document_id` enables Rule C in append_to_current_publish (cascade-skip
    -- the matching publish_content op, which has a different target_id).
    -- `name` carries through for publish_operation_deleted_node fallback.
    -- `order_index` lets the add+delete cancel path fold the final shape onto
    -- the skipped add op for restore (symbols have no `type` column).
    perform app_private.append_to_current_publish(
      v_tree, 'delete', OLD.id, '{}'::jsonb,
      jsonb_build_object(
        'slug', OLD.slug,
        'name', OLD.name,
        'parent_id', OLD.parent_id,
        'node_type', OLD.node_type,
        'document_id', OLD.document_id,
        'order_index', OLD.order_index,
        'icon', OLD.icon
      )
    );
    return OLD;
  end if;

  if OLD.parent_id is distinct from NEW.parent_id
     or OLD.order_index is distinct from NEW.order_index then
    perform app_private.append_to_current_publish(
      v_tree, 'move', NEW.id,
      jsonb_build_object(
        'new_parent_id', NEW.parent_id,
        'new_order_index', NEW.order_index
      ),
      jsonb_build_object(
        'parent_id', OLD.parent_id,
        'order_index', OLD.order_index
      )
    );
  end if;

  if OLD.slug is distinct from NEW.slug then
    perform app_private.append_to_current_publish(
      v_tree, 'rename_slug', NEW.id,
      jsonb_build_object('new_slug', NEW.slug),
      jsonb_build_object('slug', OLD.slug)
    );
  end if;

  if OLD.name is distinct from NEW.name or OLD.icon is distinct from NEW.icon then
    perform app_private.append_to_current_publish(
      v_tree, 'update_metadata', NEW.id,
      jsonb_build_object('name', NEW.name, 'icon', NEW.icon),
      jsonb_build_object('name', OLD.name, 'icon', OLD.icon)
    );
  end if;

  return NEW;
end;
$$;

create or replace trigger _000_lock_draft_publish
  before insert or update or delete on app_public.symbol_tree
  for each statement execute function app_private.tg__lock_draft_publish();

create or replace trigger symbol_tree_publish_op
  after insert or update or delete on app_public.symbol_tree
  for each row execute function app_private.symbol_tree_publish_op_trigger();


create or replace function app_private.publish_carry_on_failure_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
declare
  v_draft_id uuid;
  v_max_attempts constant int := 3;
begin
  -- Fire only on transitions INTO 'failed' (and not when an already-failed
  -- row is otherwise updated).
  if OLD.status = 'failed' or NEW.status <> 'failed' then return NEW; end if;

  -- Skip the whole carry if no failed ops are still under the attempt cap.
  -- Otherwise we'd materialise an empty draft every time a poison-pill
  -- publish failed.
  if not exists (
    select 1 from app_public.publish_operation
    where publish_id = NEW.id
      and status = 'failed'
      and attempt_count < v_max_attempts
  ) then
    return NEW;
  end if;

  v_draft_id := app_private.draft_publish_for_update(NEW.created_by);

  -- Carry each just-failed op into the draft as pending, with attempt_count
  -- bumped. ON CONFLICT DO NOTHING handles the edge case where the draft
  -- already has an op for the same target (e.g. an in-flight edit landed
  -- concurrently). A collection item keeps any pending op of the draft, which
  -- decided its state since; one item never holds two.
  insert into app_public.publish_operation
    (publish_id, tree, operation, target_id, payload, expected_prior_state,
     created_by, created_via, status, attempt_count)
  select
    v_draft_id, f.tree, f.operation, f.target_id, f.payload, f.expected_prior_state,
    f.created_by, f.created_via, 'pending', f.attempt_count + 1
  from app_public.publish_operation f
  where f.publish_id = NEW.id
    and f.status = 'failed'
    and f.attempt_count < v_max_attempts
    and not (f.tree = 'collection' and exists (
      select from app_public.publish_operation d
      where d.publish_id = v_draft_id and d.tree = 'collection'
        and d.target_id = f.target_id and d.status = 'pending'
    ))
  on conflict (publish_id, tree, target_id, operation) do nothing;

  return NEW;
end;
$$;

create or replace trigger publish_carry_on_failure
  after update of status on app_public.publish
  for each row execute function app_private.publish_carry_on_failure_trigger();


-- No FK links publish_content / unpublish ops to a variant, so skip them here
-- instead of at apply time (mirrors cascade_published_delete and Rule C).
-- Both tree kinds are listed to keep publish_operation_target_idx usable.
create or replace function app_private.variant_delete_skip_publish_ops_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
begin
  update app_public.publish_operation po
  set status = 'skipped',
      error_reason = 'superseded: variant deleted',
      updated_at = now()
  from app_public.publish p
  where po.publish_id = p.id
    and p.status in ('draft', 'pending', 'applying')
    and po.status = 'pending'
    and po.tree in ('document', 'symbol')
    and po.operation in ('publish_content', 'unpublish')
    and po.target_id = OLD.id;

  return OLD;
end;
$$;

create or replace trigger _500_skip_publish_ops_on_variant_delete
  after delete on app_public.document_variant
  for each row execute function app_private.variant_delete_skip_publish_ops_trigger();


-- pg_notify drops duplicate payloads within a transaction, so a bulk change
-- announces each publish once.
create or replace function app_private.tg__graphql_publish_operation()
returns trigger language plpgsql as $$
declare
  v_op app_public.publish_operation := case when TG_OP = 'DELETE' then old else new end;
begin
  if TG_OP = 'UPDATE'
    and new.tree <> 'collection'
    and new.operation = 'publish_content'
    and old.status = 'pending' and new.status = 'pending'
    and old.publish_id = new.publish_id then
    return null;
  end if;
  perform pg_notify('publish_operation:all', json_build_object(
    'event', 'changed',
    'id', v_op.publish_id,
    'variantOps', v_op.tree <> 'collection' and v_op.operation in ('publish_content', 'unpublish'),
    'collection', case when v_op.tree = 'collection' then v_op.payload->>'collection' end
  )::text);
  return null;
end;
$$;

comment on function app_private.tg__graphql_publish_operation() is 'Announces changed operations once per publish and transaction; `variantOps` is true when a variant''s `publish_content` or `unpublish` op changed, `collection` names the collection of a changed item op. Content syncs re-upserting a pending variant op stay silent; every collection item save announces itself.';
--! EndIncluded functions/publish-triggers.sql

create type app_public.publish_affected_targets as (
  slug_paths         text[],
  subtree_slug_paths text[],
  variant_ids        uuid[],
  symbol_ids         uuid[],
  symbol_slug_paths  text[],
  collection_names   text[],
  collection_item_ids   uuid[],
  bulk_collection_names text[],
  documents_changed     boolean
);

comment on type app_public.publish_affected_targets is 'Cache targets of the applied operations of a publish. Each list is distinct and null when empty.';
comment on column app_public.publish_affected_targets.slug_paths is 'Page slug paths whose content or URL changed, including the old path of moved, renamed or deleted pages.';
comment on column app_public.publish_affected_targets.subtree_slug_paths is 'Old and new slug paths of pages whose URL changed or that got deleted; every page below them changed too.';
comment on column app_public.publish_affected_targets.variant_ids is 'Variants whose content was published or unpublished.';
comment on column app_public.publish_affected_targets.symbol_ids is 'Symbol documents touched by content or symbol-tree operations.';
comment on column app_public.publish_affected_targets.symbol_slug_paths is 'Live slug paths of the touched symbols, including the old path of moved, renamed or deleted ones and of every symbol below a moved or renamed folder.';
comment on column app_public.publish_affected_targets.collection_names is 'Collections whose items were published, unpublished or deleted.';
comment on column app_public.publish_affected_targets.collection_item_ids is 'Collection items whose live state or live tree position the publish changed, of collections with at most 1,000 such items.';
comment on column app_public.publish_affected_targets.bulk_collection_names is 'Collections with more changed items than that; any of their items may have changed.';
comment on column app_public.publish_affected_targets.documents_changed is E'@notNull\nWhether the publish changed the page tree or page content, so document listings may have changed.';

--! Included functions/publish-operation-fields.sql
-- Two fields (not a union): PostGraphile auto-types the polymorphism
-- downstream (DocumentTree → DocumentFolder|PageNode, SymbolTree →
-- SymbolFolder|Symbol), so a union would gain nothing.
create or replace function app_public.publish_operation_document_source(
  op app_public.publish_operation
) returns app_public.document_tree
language sql stable as $$
  select t.* from app_public.document_tree t
  where op.tree = 'document'
    and (
      (op.operation in ('publish_content', 'unpublish') and t.document_id = (
        select v.document_id from app_public.document_variant v
        where v.id = op.target_id
      ))
      or (op.operation not in ('publish_content', 'unpublish') and t.id = op.target_id)
    )
  limit 1
$$;

create or replace function app_public.publish_operation_symbol_source(
  op app_public.publish_operation
) returns app_public.symbol_tree
language sql stable as $$
  select t.* from app_public.symbol_tree t
  where op.tree = 'symbol'
    and (
      (op.operation in ('publish_content', 'unpublish') and t.document_id = (
        select v.document_id from app_public.document_variant v
        where v.id = op.target_id
      ))
      or (op.operation not in ('publish_content', 'unpublish') and t.id = op.target_id)
    )
  limit 1
$$;

create or replace function app_public.publish_operation_variant(
  op app_public.publish_operation
) returns app_public.document_variant
language sql stable as $$
  select v.* from app_public.document_variant v
  where op.operation in ('publish_content', 'unpublish') and v.id = op.target_id
  limit 1
$$;

grant execute on function app_public.publish_operation_document_source(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_symbol_source(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_variant(app_public.publish_operation) to ":DB_ROLE_USER";

create or replace function app_public.publish_operation_deleted_node(
  op app_public.publish_operation
) returns app_public.published_tree
language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  v_tree_row jsonb;
  v_state    jsonb;
  v_parent   uuid;
  v_slug     text;
begin
  if op.operation <> 'delete' then return null; end if;

  if op.deleted_subtree_snapshot is not null then
    v_tree_row := op.deleted_subtree_snapshot->0->'tree_row';
    if v_tree_row is not null then
      return jsonb_populate_record(null::app_public.published_tree, v_tree_row);
    end if;
  end if;

  -- Fall back to expected_prior_state for never-published deletes.
  v_state := op.expected_prior_state;
  if v_state is null then return null; end if;

  v_parent := nullif(v_state->>'parent_id', '')::uuid;
  v_slug   := v_state->>'slug';

  return jsonb_populate_record(null::app_public.published_tree, jsonb_build_object(
    'id',          op.target_id,
    'parent_id',   v_parent,
    'document_id', nullif(v_state->>'document_id', '')::uuid,
    'path',        replace(op.target_id::text, '-', '_'),
    'slug',        v_slug,
    'slug_path',   case
      when v_state->>'node_type' <> 'document' or v_slug is null then null
      when v_state ? 'slug_path' then v_state->>'slug_path'
      when app_private.compose_published_slug_prefix(v_parent) = '' then v_slug
      else app_private.compose_published_slug_prefix(v_parent) || '/' || v_slug
    end,
    'name',        coalesce(v_state->>'name', ''),
    'type',        null,
    'node_type',   case
      when v_state->>'node_type' = 'folder' then 'folder'
      else 'document'
    end
  ));
end;
$$;

comment on function app_public.publish_operation_deleted_node(app_public.publish_operation) is 'Root of the deleted subtree, carrying its displayed name, slug, and slug path.';

grant execute on function app_public.publish_operation_deleted_node(app_public.publish_operation) to ":DB_ROLE_USER";

-- One set-based pass instead of per-op computed columns (each copied the whole
-- op row). 10k-page seed: 501-op region delete 0.9 ms, 2000-variant content
-- publish 3.6 ms, index scans only. 250k collection ops in two collections: 52 ms.
create or replace function app_public.publish_affected_targets(
  p app_public.publish
) returns app_public.publish_affected_targets
language sql stable security definer set search_path = pg_catalog, public as $$
  with recursive ops as (
    select po.tree, po.operation, po.target_id, po.expected_prior_state, po.before_tree_state
    from app_public.publish_operation po
    where po.publish_id = p.id and po.status = 'applied' and po.tree in ('document', 'symbol')
  ),
  content as (
    select o.tree, o.target_id as variant_id, v.document_id
    from ops o
    join app_public.document_variant v on v.id = o.target_id
    where o.operation in ('publish_content', 'unpublish')
  ),
  -- before_tree_state holds the published path at apply start; pages that were
  -- never published fall back to the path the delete trigger recorded.
  tree_ops as (
    select
      pt.slug_path as path,
      case
        when o.operation = 'delete'
          then coalesce(o.before_tree_state, o.expected_prior_state)->>'slug_path'
        when o.operation in ('move', 'rename_slug')
          then nullif(o.before_tree_state->>'slug_path', pt.slug_path)
      end as previous_path
    from ops o
    left join app_public.published_tree pt on pt.id = o.target_id
    where o.tree = 'document' and o.operation not in ('publish_content', 'unpublish')
  ),
  page_paths as (
    select pt.slug_path as path, false as subtree
    from content c
    join app_public.published_tree pt on pt.document_id = c.document_id
    where c.tree = 'document' and pt.slug_path is not null
    union all
    select t.path, t.previous_path is not null from tree_ops t where t.path is not null
    union all
    select t.previous_path, true from tree_ops t where t.previous_path is not null
  ),
  collection_items as (
    select po.payload->>'collection' as name, po.target_id as id
    from app_public.publish_operation po
    where po.publish_id = p.id and po.status = 'applied' and po.tree = 'collection'
    union all
    select m.collection, m.item_id
    from app_private.collection_publish_moved_item m
    where m.publish_id = p.id
  ),
  collection_counts as (
    select ci.name, count(*) as changed from collection_items ci group by 1
  ),
  symbols as (
    select c.document_id from content c where c.tree = 'symbol'
    union
    select coalesce(st.document_id, nullif(o.expected_prior_state->>'document_id', '')::uuid)
    from ops o
    left join app_public.symbol_tree st on st.id = o.target_id
    where o.tree = 'symbol' and o.operation not in ('publish_content', 'unpublish')
  ),
  -- A moved or renamed node changes the live path of every symbol below it.
  symbol_tree_ops as (
    select ps.id, ps.node_type, ps.slug_path,
           nullif(o.before_tree_state->>'slug_path', ps.slug_path) as previous_path
    from ops o
    left join app_public.published_symbol_tree ps on ps.id = o.target_id
    where o.tree = 'symbol' and o.operation in ('move', 'rename_slug', 'delete')
  ),
  moved_symbols as (
    select t.id, t.node_type, t.slug_path, t.previous_path
    from symbol_tree_ops t
    where t.slug_path is not null and t.previous_path is not null
    union all
    select c.id, c.node_type, c.slug_path, m.previous_path || '/' || c.slug
    from moved_symbols m
    join app_public.published_symbol_tree c on c.parent_id = m.id
  ),
  symbol_paths as (
    select ps.slug_path as path
    from app_public.published_symbol_tree ps
    join symbols s on s.document_id = ps.document_id
    union
    select m.slug_path from moved_symbols m where m.node_type = 'symbol'
    union
    select m.previous_path from moved_symbols m where m.node_type = 'symbol'
    union
    select t.previous_path from symbol_tree_ops t where t.slug_path is null and t.previous_path is not null
  )
  select
    (select array_agg(distinct path order by path) from page_paths),
    (select array_agg(distinct path order by path) from page_paths where subtree),
    (select array_agg(distinct variant_id order by variant_id) from content),
    (select array_agg(document_id order by document_id) from symbols where document_id is not null),
    (select array_agg(path order by path) from symbol_paths),
    (select array_agg(c.name order by c.name) from collection_counts c),
    (
      select array_agg(distinct ci.id order by ci.id)
      from collection_items ci
      join collection_counts c on c.name = ci.name and c.changed <= 1000
    ),
    (select array_agg(c.name order by c.name) from collection_counts c where c.changed > 1000),
    exists (select from ops o where o.tree = 'document')
$$;

comment on function app_public.publish_affected_targets(app_public.publish) is 'Pages (by their live path), subtrees, variants, symbols, collections and collection items the applied operations of this publish touched, and whether page listings changed, for cache invalidation.';

grant execute on function app_public.publish_affected_targets(app_public.publish) to ":DB_ROLE_USER";
--! EndIncluded functions/publish-operation-fields.sql

create trigger _900_graphql_insert
  after insert on app_public.publish
  for each row execute function app_private.tg__graphql_subscription('create', 'publish:all');
create trigger _900_graphql_update
  after update of status on app_public.publish
  for each row execute function app_private.tg__graphql_subscription('update', 'publish:all');

create constraint trigger _900_date_at_commit
  after update of status on app_public.publish
  deferrable initially deferred
  for each row when (new.status in ('applied', 'failed') and old.status is distinct from new.status)
  execute function app_private.tg__date_at_commit('applied_at');

create trigger _900_graphql_notify
  after insert or update of status, payload or delete on app_public.publish_operation
  for each row execute function app_private.tg__graphql_publish_operation();

--! split: 14-restore.sql
create type app_public.tree_kind as enum ('document', 'symbol', 'template', 'asset');

comment on type app_public.tree_kind is 'Every content tree, including the asset tree, which never publishes. `publish_tree_kind` holds the trees that publish, plus collections.';

create type app_public.orphaned_document as (
  document_id          uuid,
  deleted_at           timestamptz,
  baseline_variant_id  uuid,
  node_id              uuid,
  last_known_name      text,
  last_known_slug_path text,
  tree                 app_public.tree_kind,
  was_published        boolean,
  source_kind          text,
  source_op_id         uuid,
  deleted_by           text,
  parent_node_id       uuid,
  node_type            text
);

comment on column app_public.orphaned_document.document_id is 'The soft-deleted document. Null for folders and assets.';
comment on column app_public.orphaned_document.node_type is '`folder`, or the tree''s leaf kind (`document`, `symbol`, `template`, `asset`). Restoring a folder re-creates its whole deleted subtree.';
comment on column app_public.orphaned_document.last_known_slug_path is 'Null for page folders, which never carry a slug.';

--! split: 15-user-profile.sql
create type app_public.actor_kind as enum ('user', 'machine');

comment on type app_public.actor_kind is '`machine` for an OAuth machine client acting as itself, `user` for a person.';

create view app_public.user_profile as
  select id, name, image,
    (case when role = 'service' then 'machine' else 'user' end)::app_public.actor_kind as kind
  from app_auth."user";

comment on view app_public.user_profile is E'@behavior -query:resource:list -query:resource:connection\nPublic profile of a referenced user.';
comment on column app_public.user_profile.kind is E'@notNull\nWhether the profile is a person or a machine client; a machine client''s profile carries the client''s name.';

grant select on app_public.user_profile to ":DB_ROLE_USER";


--! Included functions/user-profile.sql
create or replace function app_public.document_variant_published_by_user(v app_public.document_variant)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = v.published_by;
end;

create or replace function app_public.document_publish_history_published_by_user(h app_public.document_publish_history)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = h.published_by;
end;

create or replace function app_public.document_publish_history_created_by_user(h app_public.document_publish_history)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = h.created_by;
end;

create or replace function app_public.document_tree_created_by_user(n app_public.document_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.created_by;
end;

create or replace function app_public.document_tree_updated_by_user(n app_public.document_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.updated_by;
end;

create or replace function app_public.symbol_tree_created_by_user(n app_public.symbol_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.created_by;
end;

create or replace function app_public.symbol_tree_updated_by_user(n app_public.symbol_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.updated_by;
end;

create or replace function app_public.template_tree_created_by_user(n app_public.template_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.created_by;
end;

create or replace function app_public.template_tree_updated_by_user(n app_public.template_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.updated_by;
end;

create or replace function app_public.published_tree_published_by_user(n app_public.published_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.published_by;
end;

create or replace function app_public.audit_publish_detail_user(d app_public.audit_publish_detail)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  join app_public.audit_log al on al.id = d.audit_id
  where up.id = al.user_id;
end;

create or replace function app_public.audit_template_detail_user(d app_public.audit_template_detail)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  join app_public.audit_log al on al.id = d.audit_id
  where up.id = al.user_id;
end;

create or replace function app_public.audit_asset_detail_user(d app_public.audit_asset_detail)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  join app_public.audit_log al on al.id = d.audit_id
  where up.id = al.user_id;
end;

create or replace function app_public.publish_created_by_user(p app_public.publish)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = p.created_by;
end;

create or replace function app_public.publish_submitted_by_user(p app_public.publish)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = p.submitted_by;
end;

create or replace function app_public.publish_operation_created_by_user(o app_public.publish_operation)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = o.created_by;
end;

create or replace function app_public.publish_contributor_profiles(p app_public.publish)
returns setof app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  where up.id = any(p.contributors)
  order by up.name;
end;

create or replace function app_public.audit_publish_detail_contributor_profiles(d app_public.audit_publish_detail)
returns setof app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  where up.id = any(d.contributors)
  order by up.name;
end;

create or replace function app_public.orphaned_document_deleted_by_user(d app_public.orphaned_document)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = d.deleted_by;
end;

comment on function app_public.document_variant_published_by_user(app_public.document_variant) is 'The user who published this variant.';
comment on function app_public.document_publish_history_published_by_user(app_public.document_publish_history) is 'The user who submitted the publish that produced this entry. Null once the user was deleted.';
comment on function app_public.document_publish_history_created_by_user(app_public.document_publish_history) is 'The user who made the change this entry published or unpublished.';
comment on function app_public.document_tree_created_by_user(app_public.document_tree) is 'The user who created this node.';
comment on function app_public.document_tree_updated_by_user(app_public.document_tree) is 'The user who last modified this node.';
comment on function app_public.symbol_tree_created_by_user(app_public.symbol_tree) is 'The user who created this node.';
comment on function app_public.symbol_tree_updated_by_user(app_public.symbol_tree) is 'The user who last modified this node.';
comment on function app_public.template_tree_created_by_user(app_public.template_tree) is 'The user who created this node.';
comment on function app_public.template_tree_updated_by_user(app_public.template_tree) is 'The user who last modified this node.';
comment on function app_public.published_tree_published_by_user(app_public.published_tree) is 'The user who last published this node.';
comment on function app_public.audit_publish_detail_user(app_public.audit_publish_detail) is 'The user who performed this action.';
comment on function app_public.audit_template_detail_user(app_public.audit_template_detail) is 'The user who performed this action.';
comment on function app_public.audit_asset_detail_user(app_public.audit_asset_detail) is 'The user who performed this action. Null for system actions.';
comment on function app_public.publish_created_by_user(app_public.publish) is 'The user who created this publish.';
comment on function app_public.publish_submitted_by_user(app_public.publish) is 'The user who submitted this publish.';
comment on function app_public.publish_operation_created_by_user(app_public.publish_operation) is 'The user who created this operation.';
comment on function app_public.publish_contributor_profiles(app_public.publish) is 'All users who contributed to this publish.';
comment on function app_public.audit_publish_detail_contributor_profiles(app_public.audit_publish_detail) is 'All users who contributed to this publish.';
comment on function app_public.orphaned_document_deleted_by_user(app_public.orphaned_document) is E'@behavior -queryField\nThe user who deleted this document.';

grant execute on function app_public.document_variant_published_by_user(app_public.document_variant) to ":DB_ROLE_USER";
grant execute on function app_public.document_publish_history_published_by_user(app_public.document_publish_history) to ":DB_ROLE_USER";
grant execute on function app_public.document_publish_history_created_by_user(app_public.document_publish_history) to ":DB_ROLE_USER";
grant execute on function app_public.document_tree_created_by_user(app_public.document_tree) to ":DB_ROLE_USER";
grant execute on function app_public.document_tree_updated_by_user(app_public.document_tree) to ":DB_ROLE_USER";
grant execute on function app_public.symbol_tree_created_by_user(app_public.symbol_tree) to ":DB_ROLE_USER";
grant execute on function app_public.symbol_tree_updated_by_user(app_public.symbol_tree) to ":DB_ROLE_USER";
grant execute on function app_public.template_tree_created_by_user(app_public.template_tree) to ":DB_ROLE_USER";
grant execute on function app_public.template_tree_updated_by_user(app_public.template_tree) to ":DB_ROLE_USER";
grant execute on function app_public.published_tree_published_by_user(app_public.published_tree) to ":DB_ROLE_USER";
grant execute on function app_public.audit_publish_detail_user(app_public.audit_publish_detail) to ":DB_ROLE_USER";
grant execute on function app_public.audit_template_detail_user(app_public.audit_template_detail) to ":DB_ROLE_USER";
grant execute on function app_public.audit_asset_detail_user(app_public.audit_asset_detail) to ":DB_ROLE_USER";
grant execute on function app_public.publish_created_by_user(app_public.publish) to ":DB_ROLE_USER";
grant execute on function app_public.publish_submitted_by_user(app_public.publish) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_created_by_user(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_contributor_profiles(app_public.publish) to ":DB_ROLE_USER";
grant execute on function app_public.audit_publish_detail_contributor_profiles(app_public.audit_publish_detail) to ":DB_ROLE_USER";
grant execute on function app_public.orphaned_document_deleted_by_user(app_public.orphaned_document) to ":DB_ROLE_USER";

create or replace function app_public.current_actor_kind() returns app_public.actor_kind
stable parallel safe
begin atomic
  select (case when app_public.current_user_role() = 'service' then 'machine' else 'user' end)::app_public.actor_kind
  where app_public.is_authenticated();
end;

comment on function app_public.current_actor_kind() is 'Whether the request acts as a person or as a machine client. Null when not authenticated.';

grant execute on function app_public.current_actor_kind() to ":DB_ROLE_USER";
grant execute on function app_public.current_actor_kind() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_image() returns text
stable parallel safe
begin atomic
  select up.image from app_public.user_profile up where up.id = app_public.current_user_id();
end;

comment on function app_public.current_user_image() is 'The URL of the profile picture of the currently authenticated user, or null without one.';

grant execute on function app_public.current_user_image() to ":DB_ROLE_USER";
--! EndIncluded functions/user-profile.sql

--! split: 16-variant-cache-invalidation.sql
--! Included functions/variant-cache-invalidation.sql
create or replace function app_public.document_variant_affected_slug_paths(
  v app_public.document_variant
) returns text[]
language sql stable security definer set search_path = pg_catalog, public as $$
  select array_agg(pt.slug_path)
  from app_public.published_tree pt
  where pt.document_id = v.document_id
    and pt.slug_path is not null
$$;

comment on function app_public.document_variant_affected_slug_paths(app_public.document_variant) is 'Live page slug paths this variant''s document is published under. Null for non-page documents.';

create or replace function app_public.document_variant_affected_symbol_id(
  v app_public.document_variant
) returns uuid
language sql stable security definer set search_path = pg_catalog, public as $$
  select v.document_id
  where exists (
    select 1 from app_public.symbol_tree st
    where st.document_id = v.document_id
  ) or exists (
    select 1 from app_public.published_symbol_tree pst
    where pst.document_id = v.document_id
  )
$$;

comment on function app_public.document_variant_affected_symbol_id(app_public.document_variant) is 'Symbol document id this variant belongs to, in the draft or the live symbol tree. Null for non-symbol documents.';

grant execute on function app_public.document_variant_affected_slug_paths(app_public.document_variant) to ":DB_ROLE_USER";
grant execute on function app_public.document_variant_affected_symbol_id(app_public.document_variant) to ":DB_ROLE_USER";
--! EndIncluded functions/variant-cache-invalidation.sql
--! Included functions/worker-jobs.sql
create or replace function app_private.job_is_live(
  p_locked_at timestamptz, p_attempts integer, p_max_attempts integer
) returns boolean
language sql stable as $$
  select p_locked_at > now() - interval '4 hours' or (p_locked_at is null and p_attempts < p_max_attempts);
$$;

comment on function app_private.job_is_live(timestamptz, integer, integer) is 'Whether a `graphile_worker.jobs` row runs now or will retry. An exhausted row keeps its key forever, and a lock older than Graphile''s 4-hour stale window belongs to a killed worker.';
--! EndIncluded functions/worker-jobs.sql
--! Included functions/variant-windows.sql
create or replace function app_private.schedule_variant_windows(p_ids uuid[]) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_ids uuid[];
  v_edges timestamptz[];
begin
  select coalesce(array_agg(e.id), '{}'), coalesce(array_agg(e.edge), '{}')
  into v_ids, v_edges
  from (
    select v.id, least(
      case when v.start_at > now() then v.start_at end,
      case when v.end_at > now() then v.end_at end
    ) as edge
    from app_public.document_variant v
    where v.id = any (p_ids) and v.status in ('published', 'changed') and v.published_data is not null
  ) as e
  where e.edge is not null;
  if cardinality(v_ids) > 0 then
    perform graphile_worker.add_jobs(array(
      select row('flipVariantWindow', json_build_object('variantId', q.id), null, q.edge, null, 'variant-window:' || q.id, 10, null)::graphile_worker.job_spec
      from unnest(v_ids, v_edges) as q(id, edge)
    ));
  end if;
  perform graphile_worker.complete_jobs(array(
    select j.id
    from graphile_worker.jobs j
    join (select unnest(p_ids) except select unnest(v_ids)) as gone(id) on j.key = 'variant-window:' || gone.id
  ));
end;
$$;

comment on function app_private.schedule_variant_windows(uuid[]) is 'Queues the window flip of each live variant among `p_ids` at its next window edge after now, behind default-priority jobs such as publishes, and drops the queued flip of the others.';


-- Batched `add_jobs` calls: 2,000 variants going live take 0.12 s (2 s one by one), 16k going offline 0.4 s.
create or replace function app_private.tg__collect_variant_window() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_ids text := concat_ws(',',
    nullif(current_setting('rblocks.variant_windows', true), ''),
    case when tg_op = 'DELETE' then old.id else new.id end
  );
begin
  if length(v_ids) >= 256 * 37 then
    perform set_config('rblocks.variant_windows', '', true);
    perform app_private.schedule_variant_windows(string_to_array(v_ids, ',')::uuid[]);
  else
    perform set_config('rblocks.variant_windows', v_ids, true);
  end if;
  return null;
end;
$$;

comment on function app_private.tg__collect_variant_window() is 'Notes a live windowed variant whose window or liveness changed, or that was deleted, scheduling every 256 noted variants.';


create or replace function app_private.tg__schedule_variant_windows() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_ids uuid[] := string_to_array(nullif(current_setting('rblocks.variant_windows', true), ''), ',')::uuid[];
begin
  if v_ids is not null then
    perform set_config('rblocks.variant_windows', '', true);
    perform app_private.schedule_variant_windows(v_ids);
  end if;
  return null;
end;
$$;

comment on function app_private.tg__schedule_variant_windows() is 'Schedules the variants the statement''s rows noted and did not schedule yet.';


create or replace function app_private.flip_variant_window(p_variant_id uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_document_id uuid;
  v_payload text := json_build_object('event', 'window', 'id', p_variant_id)::text;
begin
  select v.document_id into v_document_id
  from app_public.document_variant v
  where v.id = p_variant_id and v.status in ('published', 'changed') and v.published_data is not null
  for share;
  if found then
    perform app_private.announce_cache_change('document_variant:all', 'window', p_variant_id);
    perform pg_notify('document_variant:doc:' || v_document_id, v_payload);
  end if;
  perform app_private.schedule_variant_windows(array[p_variant_id]);
end;
$$;

comment on function app_private.flip_variant_window(uuid) is 'Announces that a live variant''s window opened or closed (event `window` on the variant channels) and records it for `cache_changes_since`, then queues its next flip.';


-- 80k variants with 23k windows, nothing missing: 20 ms.
create or replace function app_private.reconcile_variant_windows() returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_ids uuid[] := array(
    select v.id
    from app_public.document_variant v
    where v.status in ('published', 'changed') and v.published_data is not null
      and (v.start_at > now() or v.end_at > now())
      and not exists (
        select from graphile_worker.jobs j
        where j.key = 'variant-window:' || v.id
          and app_private.job_is_live(j.locked_at, j.attempts, j.max_attempts)
      )
  );
begin
  perform app_private.schedule_variant_windows(v_ids);
  return cardinality(v_ids);
end;
$$;

comment on function app_private.reconcile_variant_windows() is 'Queues the flip of every live variant with a future window edge whose flip is missing; returns how many it queued.';
--! EndIncluded functions/variant-windows.sql

create trigger _800_collect_variant_window_insert
  after insert on app_public.document_variant
  for each row when (
    new.status in ('published', 'changed') and new.published_data is not null
    and coalesce(new.start_at, new.end_at) is not null
  )
  execute function app_private.tg__collect_variant_window();
create trigger _800_collect_variant_window_update
  after update of start_at, end_at, status, published_data on app_public.document_variant
  for each row when (
    coalesce(new.start_at, new.end_at, old.start_at, old.end_at) is not null
    and (
      (new.status in ('published', 'changed') and new.published_data is not null)
      or (old.status in ('published', 'changed') and old.published_data is not null)
    )
    and (
      new.start_at is distinct from old.start_at or new.end_at is distinct from old.end_at
      or (new.status in ('published', 'changed') and new.published_data is not null)
        is distinct from (old.status in ('published', 'changed') and old.published_data is not null)
    )
  )
  execute function app_private.tg__collect_variant_window();
create trigger _800_collect_variant_window_delete
  after delete on app_public.document_variant
  for each row when (
    old.status in ('published', 'changed') and old.published_data is not null
    and coalesce(old.start_at, old.end_at) is not null
  )
  execute function app_private.tg__collect_variant_window();

create trigger _810_schedule_variant_windows
  after insert or update of start_at, end_at, status, published_data or delete on app_public.document_variant
  for each statement execute function app_private.tg__schedule_variant_windows();

--! split: 17-assets.sql
create type app_public.asset_state as enum (
  'pending', 'uploaded', 'processing', 'ready', 'failed', 'expired'
);

comment on type app_public.asset_state is 'Upload lifecycle: `pending` → `uploaded` → `processing` → `ready` or `failed`; `expired` marks reaped stale uploads.';

create type app_public.asset_classification_status as enum (
  'pending', 'completed', 'failed', 'skipped'
);

comment on type app_public.asset_classification_status is 'Progress of the automatic classification. `skipped` when no classifier is configured or the type is not classifiable.';

create type app_public.asset_error_reason as enum (
  'too_large', 'mime_mismatch', 'processing_error'
);

comment on type app_public.asset_error_reason is 'Why an asset entered the `failed` state: the file exceeded the size or pixel limit, the file content did not match its declared type, or processing crashed (`processing_error` is retryable).';

create type app_public.asset_category as enum ('image', 'video', 'other');

comment on type app_public.asset_category is 'Media category of an asset, fixed at upload start.';

create type app_public.asset_anchor as enum ('nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w');

comment on type app_public.asset_anchor is 'A compass point on the edge of an image, where the watermark is placed.';

create table app_public.asset (
  id                      uuid primary key not null default uuidv7(),
  state                   app_public.asset_state not null default 'pending',
  category                app_public.asset_category not null,
  storage_key             text not null unique,
  content_type            text not null,
  original_filename       text not null,
  size_bytes              bigint,
  etag                    text,
  width                   int,
  height                  int,
  duration_seconds        double precision,
  exif                    jsonb,
  thumbhash               text,
  sha256                  text,
  alt_text                text,
  caption                 text,
  watermark               boolean not null default false,
  watermark_position      app_public.asset_anchor,
  tags                    text[] not null default '{}',
  custom_metadata         jsonb not null default '{}'::jsonb,
  revision                int not null default 1,
  classification_status   app_public.asset_classification_status not null default 'pending',
  classification_provider text,
  classification_model    text,
  classified_at           timestamptz,
  error_reason            app_public.asset_error_reason,
  replaces_asset_id       uuid references app_public.asset(id) on delete cascade,
  search_text             tsvector not null default '',
  deleted_at              timestamptz,
  created_by              text references app_auth."user"(id) on delete set null,
  created_via             text default app_public.current_client_id(),
  updated_by              text references app_auth."user"(id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  constraint asset_content_type_format check (content_type ~ '^[\w.+-]+/[\w.+-]+$'),
  constraint asset_verified_has_size check (
    state not in ('uploaded', 'processing', 'ready') or size_bytes is not null
  ),
  constraint asset_custom_metadata_size check (pg_column_size(custom_metadata) <= 65536),
  constraint asset_replacement_unlisted check (
    replaces_asset_id is null or (state <> 'ready' and deleted_at is not null)
  )
);

comment on table app_public.asset is E'@interface mode:single type:category\n@type image name:ImageAsset attributes:width,height,thumbhash,sha256\n@type video name:VideoAsset attributes:width,height,duration_seconds\n@type other name:FileAsset attributes:sha256\n@behavior -insert -delete\nA media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata.';
comment on column app_public.asset.id is 'Unique identifier of the asset, used as the upload key.';
comment on column app_public.asset.category is E'@behavior +attribute:filterBy\nMedia category discriminating the concrete asset type. Fixed at upload start.';
comment on column app_public.asset.state is E'@behavior -insert -update\nLifecycle state of the upload pipeline.';
comment on column app_public.asset.storage_key is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nObject-storage key. Server-side only.';
comment on constraint asset_storage_key_key on app_public.asset is E'@behavior -single -update -delete';
comment on column app_public.asset.content_type is E'@behavior +attribute:filterBy\nMIME type. Declared at upload start, replaced by the server-detected type during processing.';
comment on column app_public.asset.original_filename is 'Original client filename, for display and downloads only.';
comment on column app_public.asset.size_bytes is 'Byte size verified at finalize. Null until verified.';
comment on column app_public.asset.etag is 'Storage ETag captured at finalize. Null until verified.';
comment on column app_public.asset.width is 'Pixel width. Null before processing.';
comment on column app_public.asset.height is 'Pixel height. Null before processing.';
comment on column app_public.asset.duration_seconds is 'Duration in seconds. Null before processing.';
comment on column app_public.asset.exif is E'@behavior -attribute:select\nExtracted technical metadata (GPS redacted). Null before processing.';
comment on column app_public.asset.thumbhash is 'Base64 ThumbHash preview placeholder. Null before processing.';
comment on column app_public.asset.sha256 is 'Hex SHA-256 of the content. Null before processing.';
comment on column app_public.asset.alt_text is 'Alternative text. Seeded by the classifier when empty; user edits are never overwritten.';
comment on column app_public.asset.tags is 'Search tags. Seeded by the classifier when empty, user-editable.';
comment on column app_public.asset.caption is 'Caption shown with the asset wherever a placement displays one. Null when the asset has no caption.';
comment on column app_public.asset.watermark is 'Whether delivered renditions of this image carry the watermark unless a placement switches it; the public download and the library previews always follow it. Ignored for videos and files.';
comment on column app_public.asset.watermark_position is 'Where the watermark sits. Null uses the configured default position; a position the server does not allow falls back to it as well.';
comment on column app_public.asset.custom_metadata is 'App-defined metadata as JSON, stored verbatim (max 64 KiB).';
comment on column app_public.asset.revision is 'Increases with every change to the editable metadata, including classification filling it in; `updateAssetMetadata` takes the revision an edit started from and fails when it moved on.';
comment on column app_public.asset.classification_status is E'@behavior -insert -update\nProgress of the automatic alt-text/tag classification.';
comment on column app_public.asset.classification_provider is 'Classifier provider (e.g. `anthropic`). Null when not classified.';
comment on column app_public.asset.classification_model is 'Classifier model. Null when not classified.';
comment on column app_public.asset.classified_at is 'When classification completed. Null when not classified.';
comment on column app_public.asset.error_reason is 'Machine-readable failure reason. Null unless `failed`.';
comment on column app_public.asset.replaces_asset_id is 'Set on the upload of a replacement file: the asset whose file it becomes once processed. Such an upload sits in no folder, counts as deleted and disappears when the replacement went through. Null for every asset in the library.';
comment on constraint asset_replaces_asset_id_fkey on app_public.asset is E'@fieldName replacesAsset';
comment on column app_public.asset.search_text is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nTrigger-maintained full-text search document over tree node names, tags, filename and alt text. Server-side only.';
comment on column app_public.asset.deleted_at is E'@behavior +attribute:filterBy\nSoft-delete marker set when the last tree node is removed; cleared on re-link. Purged after the retention window.';
comment on column app_public.asset.created_by is 'User who started the upload.';
comment on column app_public.asset.created_via is E'@behavior -attribute:select\nThe OAuth client the upload was started through. Null for first-party sessions.';
comment on column app_public.asset.updated_by is 'User who last modified the asset.';
comment on column app_public.asset.created_at is E'@behavior +attribute:orderBy\nWhen the upload was started.';

create index asset_active_state_idx on app_public.asset (state) where state <> 'ready';
create index asset_created_at_idx on app_public.asset (created_at desc);
create index asset_classified_recently_idx on app_public.asset (created_at) include (created_by)
  where state = 'ready' and classification_status <> 'skipped';
-- No GIN index on `tags`: nothing queries the array. search_text answers word
-- lookups but not exact-tag containment, which a tag facet would need.
create index asset_search_text_gin_idx on app_public.asset using gin (search_text);
create index asset_sha256_idx on app_public.asset (sha256) where sha256 is not null;
create index asset_deleted_at_idx on app_public.asset (deleted_at) where deleted_at is not null;
create index asset_created_via_idx on app_public.asset (created_via) where created_via is not null;
create index asset_replaces_asset_id_idx on app_public.asset (replaces_asset_id) where replaces_asset_id is not null;
create unique index asset_replacement_in_flight_idx on app_public.asset (replaces_asset_id)
  where replaces_asset_id is not null and state in ('pending', 'uploaded', 'processing');

alter table app_public.asset enable row level security;

create policy asset_select on app_public.asset
  for select using ((select app_public.has_permission('asset_read')));

create policy asset_update on app_public.asset
  for update using ((select app_public.has_permission('asset_write')));

grant select, update (alt_text, caption, watermark, watermark_position, tags, custom_metadata, updated_at) on app_public.asset to ":DB_ROLE_USER";

alter table app_public.content_ref
  add constraint content_ref_asset_fkey
  foreign key (asset_id) references app_public.asset(id) on delete cascade;

comment on constraint content_ref_asset_fkey on app_public.content_ref is E'@foreignFieldName usages';

create table app_private.asset_upload (
  asset_id              uuid primary key references app_public.asset(id) on delete cascade,
  declared_size_bytes   bigint not null,
  declared_content_type text not null,
  multipart_upload_id   text,
  created_at            timestamptz not null default now(),
  expires_at            timestamptz not null
);

comment on table app_private.asset_upload is 'In-flight upload bookkeeping (declared size/type, storage multipart upload id, expiry). Deleted when the upload is finalized; swept by the reaper after expires_at.';

create index asset_upload_expires_at_idx on app_private.asset_upload (expires_at);

--! Included functions/asset-touch.sql
create or replace function app_private.tg__asset_touch() returns trigger as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(app_public.current_user_id(), new.updated_by);
  if (new.alt_text, new.caption, new.watermark, new.watermark_position, new.tags, new.custom_metadata)
    is distinct from (old.alt_text, old.caption, old.watermark, old.watermark_position, old.tags, old.custom_metadata)
  then
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$$ language plpgsql;
--! EndIncluded functions/asset-touch.sql
--! Included functions/audit-asset.sql
create or replace function app_private.audit_asset_event(
  p_action app_public.audit_action,
  p_asset app_public.asset,
  p_actor text,
  p_via text
) returns void
language plpgsql volatile as $$
declare
  v_audit_id uuid := uuidv7();
  v_node record;
begin
  select * into v_node
  from app_public.asset_tree
  where asset_id = p_asset.id
  order by created_at, id
  limit 1;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id, client_id)
  values (v_audit_id, p_action, 'asset', p_asset.id, p_actor, p_via);

  insert into app_public.audit_asset_detail
    (audit_id, slug, slug_path, parent_id, node_type, asset_id, name)
  values (v_audit_id, v_node.slug, v_node.slug_path, v_node.parent_id, 'asset', p_asset.id, p_asset.original_filename);
end;
$$;

comment on function app_private.audit_asset_event(app_public.audit_action, app_public.asset, text, text) is 'Records an audit entry for an asset by its id, placed at the node the asset was first linked under.';


-- Uploads finish in the worker, so they are attributed to the uploader;
-- classifier seeding has no session and is not audited.
create or replace function app_private.audit_asset_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
declare
  v_action app_public.audit_action;
  v_actor text;
  v_via text := app_public.current_client_id();
begin
  if NEW.state = 'ready' and OLD.state is distinct from 'ready' then
    v_action := 'ASSET_UPLOADED';
    v_actor := coalesce(app_public.current_user_id(), NEW.created_by);
    if app_public.current_user_id() is null then v_via := NEW.created_via; end if;
  elsif OLD.alt_text is distinct from NEW.alt_text
     or OLD.caption is distinct from NEW.caption
     or OLD.watermark is distinct from NEW.watermark
     or OLD.watermark_position is distinct from NEW.watermark_position
     or OLD.tags is distinct from NEW.tags
     or OLD.custom_metadata is distinct from NEW.custom_metadata then
    v_actor := app_public.current_user_id();
    if v_actor is null then return NEW; end if;
    v_action := 'ASSET_METADATA_UPDATED';
  else
    return NEW;
  end if;

  perform app_private.audit_asset_event(v_action, NEW, v_actor, v_via);
  return NEW;
end;
$$;
--! EndIncluded functions/audit-asset.sql
--! Included functions/asset-published-notify.sql
-- Definer: the editor changing the asset may not see the reference rows.
create or replace function app_private.tg__asset_published_notify()
returns trigger as $$
begin
  if exists (
    select 1 from app_public.content_ref r
    where r.asset_id = new.id and r.in_published
  ) then
    perform app_private.announce_cache_change('asset:published', 'update', new.id);
  end if;
  return new;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.tg__asset_published_notify() is 'Announces an asset change on `asset:published` only while published content places the asset, so subscribers without `asset_read` never learn the ids of unpublished assets. Records it for `cache_changes_since`.';
--! EndIncluded functions/asset-published-notify.sql

create trigger _100_touch
  before update on app_public.asset
  for each row execute function app_private.tg__asset_touch();

create trigger _800_audit
  after update of state, alt_text, caption, watermark, watermark_position, tags, custom_metadata on app_public.asset
  for each row execute function app_private.audit_asset_trigger();

create trigger _900_graphql_insert
  after insert on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('create', 'asset:all');
create trigger _900_graphql_update
  after update on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('update', 'asset:all');
create trigger _900_graphql_delete
  after delete on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('delete', 'asset:all');

create trigger _900_graphql_published_update
  after update of state, storage_key, alt_text, caption, watermark, watermark_position, custom_metadata, width, height, thumbhash, deleted_at on app_public.asset
  for each row execute function app_private.tg__asset_published_notify();

create trigger _901_graphql_id_insert
  after insert on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('create', 'asset:id:$1', 'id');
create trigger _901_graphql_id_update
  after update on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('update', 'asset:id:$1', 'id');
create trigger _901_graphql_id_delete
  after delete on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('delete', 'asset:id:$1', 'id');

--! split: 18-asset-tree.sql
create type app_public.asset_tree_node_type as enum ('folder', 'asset');

create table app_public.asset_tree (
  id          uuid primary key not null default uuidv7(),
  parent_id   uuid references app_public.asset_tree(id) on delete cascade,
  asset_id    uuid references app_public.asset(id) on delete cascade,
  path        ltree not null,
  slug        text not null,
  slug_path   text not null,
  order_index text collate "C" not null default 'a0',
  sort_path   text collate "C" not null default 'a0',
  name        text not null default '',
  node_type   app_public.asset_tree_node_type not null default 'folder',
  created_by  text references app_auth."user"(id) on delete set null,
  updated_by  text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint asset_tree_slug_unique_per_parent unique nulls not distinct (parent_id, slug),
  constraint asset_tree_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'),
  constraint asset_tree_asset_check check (
    (node_type = 'folder' and asset_id is null) or
    (node_type = 'asset' and asset_id is not null)
  )
);

comment on table app_public.asset_tree is E'@interface mode:single type:node_type\n@type folder name:AssetFolder\n@type asset name:AssetNode attributes:asset_id\nA hierarchical tree for organizing media assets. Tree position is independent of the storage key.';
comment on column app_public.asset_tree.id is 'Unique identifier for the asset tree node.';
comment on column app_public.asset_tree.parent_id is 'Reference to the parent node. Null for root-level nodes.';
comment on column app_public.asset_tree.asset_id is 'Reference to the asset. Required for asset nodes, null for folders.';
comment on column app_public.asset_tree.path is E'@behavior -insert -update\nHierarchical path identifier for tree traversal.';
comment on column app_public.asset_tree.slug is 'URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric).';
comment on column app_public.asset_tree.slug_path is E'@behavior -insert -update\nSlug path for asset resolution (URL-form, `/`-separated).';
comment on column app_public.asset_tree.order_index is 'Fractional index string for sibling ordering, computed client-side.';
comment on column app_public.asset_tree.sort_path is E'@behavior -insert -update\nSort key for stable tree ordering.';
comment on column app_public.asset_tree.node_type is 'Node type discriminator: `folder` or `asset`.';
comment on column app_public.asset_tree.name is 'Display name of the asset or folder. Empty string when unset; UI falls back to the slug.';
comment on column app_public.asset_tree.created_by is 'User who created this node.';
comment on column app_public.asset_tree.updated_by is 'User who last modified this node.';

create index asset_tree_path_gist_idx on app_public.asset_tree using gist (path);
create unique index asset_tree_slug_path_unique on app_public.asset_tree (slug_path);
create index asset_tree_parent_id_idx on app_public.asset_tree(parent_id);
create index asset_tree_asset_id_idx on app_public.asset_tree(asset_id);
create index asset_tree_parent_order_idx on app_public.asset_tree(parent_id, order_index);
create index asset_tree_sort_path_idx on app_public.asset_tree(sort_path);
create index asset_tree_folder_sort_idx on app_public.asset_tree(sort_path) where node_type = 'folder';

alter table app_public.asset_tree enable row level security;

create policy asset_tree_select on app_public.asset_tree
  for select using ((select app_public.has_permission('asset_read')));

grant select on app_public.asset_tree to ":DB_ROLE_USER";

--! Included functions/asset-tree-guards.sql
create or replace function app_private.enforce_asset_tree_parent_shape() returns trigger as $$
declare
  parent_node_type text;
begin
  if new.parent_id is not null then
    select node_type into parent_node_type
    from app_public.asset_tree where id = new.parent_id;

    if parent_node_type is distinct from 'folder' then
      raise exception 'Assets and folders can only live inside folders or at the root';
    end if;
  end if;
  return new;
end;
$$ language plpgsql;

create or replace function app_private.mark_asset_orphan_on_tree_delete()
returns trigger security definer set search_path = pg_catalog, public language plpgsql as $$
begin
  if OLD.asset_id is null then
    return OLD;
  end if;

  -- Waits for a concurrent link of the asset (its foreign key check holds a key share lock), so
  -- the check below sees it; parallel deletes of its last nodes run one after the other.
  perform 1 from app_public.asset where id = OLD.asset_id for update;
  if exists (select 1 from app_public.asset_tree where asset_id = OLD.asset_id) then
    return OLD;
  end if;

  update app_public.asset
  set deleted_at = now(), updated_at = now()
  where id = OLD.asset_id and deleted_at is null;

  return OLD;
end;
$$;

comment on function app_private.mark_asset_orphan_on_tree_delete() is 'Soft-deletes an asset once its last tree node is removed. The retention worker purges soft-deleted assets together with their storage objects.';

create or replace function app_private.clear_asset_orphan_on_tree_link()
returns trigger security definer set search_path = pg_catalog, public language plpgsql as $$
begin
  if NEW.asset_id is not null then
    update app_public.asset
    set deleted_at = null, updated_at = now()
    where id = NEW.asset_id and deleted_at is not null;
  end if;
  return NEW;
end;
$$;

comment on function app_private.clear_asset_orphan_on_tree_link() is 'Clears the soft-delete marker when an asset is linked back into the tree before the purge window elapses.';
--! EndIncluded functions/asset-tree-guards.sql

create trigger enforce_asset_tree_parent_shape
  before insert or update of parent_id on app_public.asset_tree
  for each row execute function app_private.enforce_asset_tree_parent_shape();

create trigger _500_mark_asset_orphan
  after delete on app_public.asset_tree
  for each row execute function app_private.mark_asset_orphan_on_tree_delete();
create trigger _500_clear_asset_orphan
  after insert on app_public.asset_tree
  for each row execute function app_private.clear_asset_orphan_on_tree_link();

create trigger audit_asset_tree
  after insert or delete or update of parent_id, slug, name, order_index on app_public.asset_tree
  for each row execute function app_private.audit_tree_trigger('asset');

create trigger _900_graphql_insert
  after insert on app_public.asset_tree
  for each row execute function app_private.tg__graphql_tree_insert('asset_tree:all');
create trigger _900_graphql_update
  after update on app_public.asset_tree
  referencing new table as new_rows
  for each statement execute function app_private.tg__graphql_tree_update('asset_tree:all');
create trigger _900_graphql_delete
  after delete on app_public.asset_tree
  referencing old table as old_rows
  for each statement execute function app_private.tg__graphql_tree_delete('asset_tree:all');

--! Included functions/tree-views.sql
create or replace view app_private.content_tree_node with (security_invoker = true) as
  select 'document'::app_public.tree_kind as tree, t.id, t.path, t.document_id,
         t.name, t.slug, t.slug_path, t.node_type::text as node_type
  from app_public.document_tree t
  union all
  select 'symbol', t.id, t.path, t.document_id, t.name, t.slug, t.slug_path, t.node_type::text
  from app_public.symbol_tree t
  union all
  select 'template', t.id, t.path, t.document_id, t.name, t.slug, t.slug_path, t.node_type::text
  from app_public.template_tree t
  union all
  select 'asset', t.id, t.path, null, t.name, t.slug, t.slug_path, t.node_type::text
  from app_public.asset_tree t;

comment on view app_private.content_tree_node is 'Every tree node of the four trees in one relation. Filtering on `tree` prunes the other branches, so per-tree indexes stay in use.';

grant select on app_private.content_tree_node to ":DB_ROLE_USER";

create or replace view app_public.document_location with (security_invoker = true) as
  select distinct on (n.document_id) n.document_id, n.tree, n.id as node_row_id, n.name, n.slug_path
  from app_private.content_tree_node n
  where n.document_id is not null
  order by n.document_id, n.tree, n.id;

comment on view app_public.document_location is E'@unique document_id|@behavior -single\n@foreignKey (document_id) references app_public.document (id)|@foreignFieldName location\n@behavior -query:resource:list -query:resource:connection -insert -update -delete\nWhere a document lives: its tree and the node that holds it, pages before symbols before templates. Null for a document no tree node holds, e.g. one in the trash.';
comment on column app_public.document_location.document_id is E'@notNull';
comment on column app_public.document_location.tree is E'@notNull\nThe tree holding the document: `document` for pages, `symbol` or `template`.';
comment on column app_public.document_location.name is E'@notNull';
comment on column app_public.document_location.node_row_id is E'@notNull\nRow id of the tree node, as used in editor URLs.';
comment on column app_public.document_location.slug_path is 'Slug path of the node. Null for page nodes without a slug.';

grant select on app_public.document_location to ":DB_ROLE_USER";
--! EndIncluded functions/tree-views.sql
--! Included functions/asset-tree.sql
create or replace function app_public.add_asset_node(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.asset_tree_node_type default 'folder',
  p_asset_id uuid default null,
  p_order_index text default null,
  p_name text default ''
) returns app_public.asset_tree as $$
declare
  result_id uuid;
  result app_public.asset_tree;
begin
  if p_asset_id is not null then
    perform app_private.assert_asset_linkable(p_asset_id);
  end if;

  result_id := app_private.add_tree_node_impl(
    'app_public.asset_tree', p_parent_id, p_slug, p_asset_id, p_order_index, p_node_type::text, p_name,
    p_ref_column => 'asset_id', p_permission => 'asset_write'
  );
  select * into result from app_public.asset_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.add_asset_node(uuid, text, app_public.asset_tree_node_type, uuid, text, text) is 'Creates a new asset tree node (folder or asset) under the given parent. A folder without `pSlug` takes one derived from `pName`. Asset nodes are normally created by the upload mutations.';

grant execute on function app_public.add_asset_node(uuid, text, app_public.asset_tree_node_type, uuid, text, text) to ":DB_ROLE_USER";


create or replace function app_public.move_asset_node(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns app_public.asset_tree as $$
declare
  result_id uuid;
  result app_public.asset_tree;
begin
  result_id := app_private.move_tree_node_impl(
    'app_public.asset_tree', p_node_id, p_new_parent_id, p_new_order_index,
    p_permission => 'asset_write'
  );
  select * into result from app_public.asset_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_asset_node(uuid, uuid, text) is 'Moves an asset tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle.';

grant execute on function app_public.move_asset_node(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.reorder_asset_node(
  p_node_id uuid,
  p_new_order_index text
) returns app_public.asset_tree as $$
declare
  result_id uuid;
  result app_public.asset_tree;
begin
  result_id := app_private.reorder_tree_node_impl(
    'app_public.asset_tree', p_node_id, p_new_order_index,
    p_permission => 'asset_write'
  );
  select * into result from app_public.asset_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.reorder_asset_node(uuid, text) is 'Updates the order index of an asset tree node to change its position among siblings.';

grant execute on function app_public.reorder_asset_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_asset_node_slug(
  p_node_id uuid,
  p_new_slug text
) returns app_public.asset_tree as $$
declare
  result_id uuid;
  result app_public.asset_tree;
begin
  result_id := app_private.rename_tree_node_slug_impl(
    'app_public.asset_tree', p_node_id, p_new_slug,
    p_permission => 'asset_write'
  );
  select * into result from app_public.asset_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.rename_asset_node_slug(uuid, text) is 'Renames the slug of an asset tree node. Updates the `slugPath` for the node and all its descendants.';

grant execute on function app_public.rename_asset_node_slug(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_asset_node_name(
  p_node_id uuid,
  p_new_name text
) returns app_public.asset_tree as $$
declare
  user_id text := current_setting('jwt.claims.user_id', true);
  current_slug text;
  current_type text;
  derived_slug text := app_private.slugify(p_new_name);
  result app_public.asset_tree;
begin
  perform app_private.assert_permission('asset_write');

  select slug, node_type into strict current_slug, current_type
  from app_public.asset_tree where id = p_node_id;

  if current_type = 'folder' and derived_slug <> '' and derived_slug is distinct from current_slug then
    perform app_private.rename_tree_node_slug_impl(
      'app_public.asset_tree', p_node_id, derived_slug, p_permission => 'asset_write'
    );
  end if;

  update app_public.asset_tree
  set name = p_new_name, updated_by = user_id, updated_at = now()
  where id = p_node_id;

  select * into result from app_public.asset_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile strict security definer set search_path = pg_catalog, public;

comment on function app_public.rename_asset_node_name(uuid, text) is 'Updates the display name of an asset tree node. Folders also take a slug derived from the new name (kept when the name has no URL-safe characters); assets keep the slug of their uploaded file.';

grant execute on function app_public.rename_asset_node_name(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.delete_asset_node(
  p_node_id uuid
) returns uuid as $$
  select app_private.delete_tree_node_impl('app_public.asset_tree', p_node_id, 'asset_write')
$$ language sql volatile strict;

comment on function app_public.delete_asset_node(uuid) is 'Deletes an asset tree node. Descendants are removed via cascade; unreferenced assets are soft-deleted.';

grant execute on function app_public.delete_asset_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.asset_children(
  p_parent_id uuid default null
) returns setof app_public.asset_tree
stable parallel safe rows 10
begin atomic
  select * from app_public.asset_tree dt
  where (p_parent_id is null and dt.parent_id is null)
     or dt.parent_id = p_parent_id
  order by dt.order_index, dt.id;
end;

comment on function app_public.asset_children(uuid) is 'Returns the direct children of an asset tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes.';

grant execute on function app_public.asset_children(uuid) to ":DB_ROLE_USER";


create or replace function app_public.fetch_asset_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.asset_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.asset_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.asset_tree dt
    where
      case
        when root_path is null then true
        else dt.path <@ root_path
      end
      and case
        when p_max_depth is null then true
        when root_path is null then nlevel(dt.path) <= p_max_depth
        else nlevel(dt.path) - root_depth <= p_max_depth
      end
    order by dt.sort_path, dt.id;
end;
$$ language plpgsql stable parallel safe rows 100;

comment on function app_public.fetch_asset_subtree(uuid, int) is 'Returns all asset tree nodes in a subtree as a flat list, ordered for depth-first traversal.';

grant execute on function app_public.fetch_asset_subtree(uuid, int) to ":DB_ROLE_USER";


create or replace function app_public.resolve_asset_path(
  p_url_path text
) returns app_public.asset_tree
stable parallel safe strict
begin atomic
  select dt.*
  from app_public.asset_tree dt
  where dt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_asset_path(text) is 'Resolves a slash-separated path (e.g. `marketing/hero.png`) to an asset tree node.';

grant execute on function app_public.resolve_asset_path(text) to ":DB_ROLE_USER";
--! EndIncluded functions/asset-tree.sql
--! Included functions/assets.sql
create or replace function app_private.register_pending_asset(
  p_filename text,
  p_content_type text,
  p_category app_public.asset_category,
  p_extension text,
  p_size_bytes bigint,
  p_ttl_seconds int,
  p_max_pending int,
  p_replaces_asset_id uuid default null
) returns uuid as $$
declare
  v_user_id text := current_setting('jwt.claims.user_id', true);
  v_id uuid := uuidv7();
  v_pending_count int;
begin
  -- Parallel begins of one user would each count only committed uploads.
  perform pg_advisory_xact_lock(hashtext('app_public.begin_asset_upload'), hashtext(v_user_id));
  select count(*) into v_pending_count
  from app_public.asset
  where created_by = v_user_id and state = 'pending';

  if v_pending_count >= p_max_pending then
    raise exception 'Too many uploads in progress (limit %)', p_max_pending
      using errcode = 'BL003';
  end if;

  insert into app_public.asset
    (id, storage_key, content_type, category, original_filename, created_by, updated_by, replaces_asset_id, deleted_at)
  values
    (v_id, to_char(now() at time zone 'utc', 'YYYY/MM/') || v_id || '.' || p_extension,
     p_content_type, p_category, p_filename, v_user_id, v_user_id, p_replaces_asset_id,
     -- No tree node ever holds a replacement upload.
     case when p_replaces_asset_id is not null then now() end);

  insert into app_private.asset_upload (asset_id, declared_size_bytes, declared_content_type, expires_at)
  values (v_id, p_size_bytes, p_content_type, now() + make_interval(secs => p_ttl_seconds));

  return v_id;
end;
$$ language plpgsql volatile;

comment on function app_private.register_pending_asset(text, text, app_public.asset_category, text, bigint, int, int, uuid) is 'Inserts a pending asset with a server-minted storage key and its upload bookkeeping row, within the uploader''s limit of pending uploads. The upload of a replacement file starts out soft-deleted, so nothing lists or delivers it. Returns the new asset id.';


create or replace function app_private.begin_asset_upload(
  p_parent_id uuid,
  p_slug text,
  p_name text,
  p_filename text,
  p_content_type text,
  p_category app_public.asset_category,
  p_extension text,
  p_size_bytes bigint,
  p_order_index text,
  p_ttl_seconds int,
  p_max_pending int
) returns app_public.asset as $$
declare
  v_id uuid;
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  v_id := app_private.register_pending_asset(
    p_filename, p_content_type, p_category, p_extension, p_size_bytes, p_ttl_seconds, p_max_pending
  );

  perform app_private.add_tree_node_impl(
    'app_public.asset_tree', p_parent_id, p_slug, v_id, p_order_index, 'asset',
    coalesce(p_name, p_filename),
    p_ref_column => 'asset_id', p_permission => 'asset_write'
  );

  select * into strict result from app_public.asset where id = v_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.begin_asset_upload(uuid, text, text, text, text, app_public.asset_category, text, bigint, text, int, int) is 'Registers a pending asset with a server-minted storage key, its upload bookkeeping row and its tree node. Called by the upload mutations before presigning.';

grant execute on function app_private.begin_asset_upload(uuid, text, text, text, text, app_public.asset_category, text, bigint, text, int, int) to ":DB_ROLE_USER";


create or replace function app_public.asset_replacement_upload(a app_public.asset) returns app_public.asset
language sql stable as $$
  select s.* from app_public.asset s
  where s.replaces_asset_id = a.id and s.state in ('pending', 'uploaded', 'processing')
$$;

comment on function app_public.asset_replacement_upload(app_public.asset) is 'The upload of a replacement file that is on its way for this asset, uploading or being processed; `abortAssetUpload` cancels it while it is uploading. Null when none is on its way, also once it went through or failed.';

grant execute on function app_public.asset_replacement_upload(app_public.asset) to ":DB_ROLE_USER";


create or replace function app_private.begin_asset_replacement(
  p_asset_id uuid,
  p_filename text,
  p_content_type text,
  p_category app_public.asset_category,
  p_extension text,
  p_size_bytes bigint,
  p_ttl_seconds int,
  p_max_pending int
) returns app_public.asset as $$
declare
  v_target app_public.asset;
  v_id uuid;
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  select * into v_target from app_public.asset where id = p_asset_id for no key update;
  if not found or v_target.state <> 'ready' or v_target.deleted_at is not null then
    raise exception 'Asset % cannot be replaced', p_asset_id
      using errcode = 'BL002';
  end if;
  if v_target.category <> p_category then
    raise exception 'Asset % holds a % file; a % file cannot replace it', p_asset_id, v_target.category, p_category
      using errcode = 'BL027';
  end if;
  if (app_public.asset_replacement_upload(v_target)).id is not null then
    raise exception 'Asset % has a replacement in flight', p_asset_id
      using errcode = 'BL028';
  end if;

  v_id := app_private.register_pending_asset(
    p_filename, p_content_type, p_category, p_extension, p_size_bytes, p_ttl_seconds, p_max_pending, p_asset_id
  );

  select * into strict result from app_public.asset where id = v_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.begin_asset_replacement(uuid, text, text, app_public.asset_category, text, bigint, int, int) is 'Registers the pending upload of a replacement file for a `ready` asset that is not in the trash: an asset row of its own with `replaces_asset_id` set and no tree node, so the upload, finalize and processing steps treat it like any upload. The file must be of the asset''s category (`BL027`) and only one replacement per asset may be in flight (`BL028`). Called by the replacement upload mutations before presigning.';

grant execute on function app_private.begin_asset_replacement(uuid, text, text, app_public.asset_category, text, bigint, int, int) to ":DB_ROLE_USER";


create or replace function app_public.update_asset_metadata(
  p_asset_id uuid,
  p_alt_text text,
  p_tags text[],
  p_custom_metadata jsonb,
  p_caption text default null,
  p_watermark boolean default false,
  p_watermark_position app_public.asset_anchor default null,
  p_revision integer default null
) returns app_public.asset as $$
declare
  v_revision integer;
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  select revision into v_revision
  from app_public.asset
  where id = p_asset_id and replaces_asset_id is null
  for update;

  if not found then
    raise exception 'Asset % does not exist', p_asset_id
      using errcode = 'BL002';
  end if;
  if p_revision is not null and v_revision <> p_revision then
    raise exception 'Asset % changed since revision %', p_asset_id, p_revision
      using errcode = 'BL021', detail = v_revision::text;
  end if;

  update app_public.asset
  set alt_text = p_alt_text,
      caption = p_caption,
      watermark = coalesce(p_watermark, false),
      watermark_position = p_watermark_position,
      tags = coalesce(p_tags, '{}'),
      custom_metadata = coalesce(p_custom_metadata, '{}'::jsonb)
  where id = p_asset_id
  returning * into result;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.update_asset_metadata(uuid, text, text[], jsonb, text, boolean, app_public.asset_anchor, integer) is 'Replaces the user-editable metadata of an asset: alt text and caption (null clears them), tags, custom fields, whether it carries the watermark (null means no) and the watermark position (null uses the default position). Fails with `BL021` (current revision in the detail) when the asset moved past `pRevision`; a null revision skips that check.';

grant execute on function app_public.update_asset_metadata(uuid, text, text[], jsonb, text, boolean, app_public.asset_anchor, integer) to ":DB_ROLE_USER";


create or replace function app_private.assert_asset_linkable(
  p_asset_id uuid
) returns void as $$
begin
  if not exists (
    select 1 from app_public.asset where id = p_asset_id and state = 'ready'
  ) then
    raise exception 'Asset % is not available for linking', p_asset_id
      using errcode = 'BL002';
  end if;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.assert_asset_linkable(uuid) is 'Raises unless the asset exists and is `ready`. Guards tree linking so expired or failed uploads cannot be re-attached as nodes without bytes.';

grant execute on function app_private.assert_asset_linkable(uuid) to ":DB_ROLE_USER";


create or replace function app_private.get_asset_upload_info(
  p_asset_id uuid
) returns table (
  storage_key text,
  state app_public.asset_state,
  multipart_upload_id text,
  declared_size_bytes bigint
) as $$
begin
  perform app_private.assert_permission('asset_write');

  return query
    select a.storage_key, a.state, u.multipart_upload_id, u.declared_size_bytes
    from app_public.asset a
    left join app_private.asset_upload u on u.asset_id = a.id
    where a.id = p_asset_id;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.get_asset_upload_info(uuid) is 'Internal lookup joining the asset with its in-flight upload bookkeeping. Empty when the asset does not exist.';

grant execute on function app_private.get_asset_upload_info(uuid) to ":DB_ROLE_USER";


create or replace function app_private.get_asset_download_info(
  p_asset_id uuid,
  p_require_read boolean default false
) returns table (
  storage_key text,
  content_type text,
  original_filename text,
  size_bytes bigint,
  etag text,
  watermark boolean,
  watermark_position app_public.asset_anchor,
  category app_public.asset_category,
  state app_public.asset_state
) as $$
begin
  if p_require_read then
    perform app_private.assert_permission('asset_read');
  end if;

  return query
    select a.storage_key, a.content_type, a.original_filename, a.size_bytes, a.etag,
           a.watermark, a.watermark_position, a.category, a.state
    from app_public.asset a
    where a.id = p_asset_id
      and a.deleted_at is null
      and a.state in ('uploaded', 'processing', 'ready');
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.get_asset_download_info(uuid, boolean) is 'Delivery lookup backing the download endpoint: storage key, headers (content type, filename, size, etag) and the columns that decide on a watermarked rendition (watermark, its position, category, state) for a non-deleted, downloadable asset. Empty when the asset does not exist or is not downloadable. The endpoint is public and serves a watermarked rendition of watermarked images; `p_require_read` backs its unmarked-original variant and requires the `asset_read` permission (raises otherwise).';

grant execute on function app_private.get_asset_download_info(uuid, boolean) to ":DB_ROLE_USER";


create or replace function app_private.set_asset_multipart_id(
  p_asset_id uuid,
  p_upload_id text
) returns void as $$
declare
  v_updated int;
begin
  perform app_private.assert_permission('asset_write');

  update app_private.asset_upload
  set multipart_upload_id = p_upload_id
  where asset_id = p_asset_id
    and multipart_upload_id is null
    and exists (select 1 from app_public.asset where id = p_asset_id and state = 'pending');

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    raise exception 'Asset % is not awaiting a multipart upload', p_asset_id
      using errcode = 'BL002';
  end if;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.set_asset_multipart_id(uuid, text) is 'Records the storage multipart upload id for a pending asset. One-shot: raises when the asset is not pending or already has a multipart upload.';

grant execute on function app_private.set_asset_multipart_id(uuid, text) to ":DB_ROLE_USER";


create or replace function app_private.mark_asset_uploaded(
  p_asset_id uuid,
  p_size_bytes bigint,
  p_etag text
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  update app_public.asset
  set state = 'uploaded', size_bytes = p_size_bytes, etag = p_etag
  where id = p_asset_id and state = 'pending'
  returning * into result;

  if not found then
    select * into result from app_public.asset where id = p_asset_id;
    if not found or result.state in ('failed', 'expired') then
      raise exception 'Asset % is not awaiting finalization', p_asset_id
        using errcode = 'BL002';
    end if;
    return result;
  end if;

  delete from app_private.asset_upload where asset_id = p_asset_id;

  perform graphile_worker.add_job(
    'processAsset',
    json_build_object('assetId', p_asset_id),
    job_key := 'process-asset:' || p_asset_id,
    job_key_mode := 'replace',
    max_attempts := 3,
    queue_name := 'assets'
  );

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.mark_asset_uploaded(uuid, bigint, text) is 'Moves a verified upload from `pending` to `uploaded` and enqueues metadata processing. Idempotent: repeated calls return the current row once the upload left `pending`; raises for failed or expired uploads.';

grant execute on function app_private.mark_asset_uploaded(uuid, bigint, text) to ":DB_ROLE_USER";


create or replace function app_private.fail_asset_upload_internal(
  p_asset_id uuid,
  p_reason app_public.asset_error_reason,
  p_delete_object boolean default false
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  update app_public.asset
  set state = 'failed', error_reason = p_reason
  where id = p_asset_id and state in ('pending', 'uploaded', 'processing')
  returning * into result;

  if not found then
    select * into result from app_public.asset where id = p_asset_id;
    if not found or result.state <> 'failed' then
      raise exception 'Asset % cannot be marked failed', p_asset_id
        using errcode = 'BL002';
    end if;
    return result;
  end if;

  delete from app_private.asset_upload where asset_id = p_asset_id;

  if p_delete_object or result.replaces_asset_id is not null then
    perform graphile_worker.add_job(
      'deleteAssetObjects',
      json_build_object('keys', json_build_array(result.storage_key)),
      job_key := 'delete-asset-object:' || p_asset_id,
      job_key_mode := 'replace',
      max_attempts := 10
    );
  end if;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.fail_asset_upload_internal(uuid, app_public.asset_error_reason, boolean) is 'Marks an in-flight asset as failed with a machine-readable reason, optionally enqueueing deletion of the stored object (rejected bytes). The object of a replacement upload always goes, as such an upload cannot be retried. Worker/owner variant without a permission check.';


create or replace function app_private.fail_asset_upload(
  p_asset_id uuid,
  p_reason app_public.asset_error_reason,
  p_delete_object boolean default false
) returns app_public.asset as $$
begin
  perform app_private.assert_permission('asset_write');
  return app_private.fail_asset_upload_internal(p_asset_id, p_reason, p_delete_object);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.fail_asset_upload(uuid, app_public.asset_error_reason, boolean) is 'Marks an in-flight asset as failed with a machine-readable reason. Requires asset_write.';

grant execute on function app_private.fail_asset_upload(uuid, app_public.asset_error_reason, boolean) to ":DB_ROLE_USER";


create or replace function app_private.expire_asset_upload_internal(
  p_asset_id uuid
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  update app_public.asset
  set state = 'expired'
  where id = p_asset_id and state = 'pending'
  returning * into result;

  if not found then
    return null;
  end if;

  delete from app_private.asset_upload where asset_id = p_asset_id;
  delete from app_public.asset_tree where asset_id = p_asset_id;

  perform graphile_worker.add_job(
    'deleteAssetObjects',
    json_build_object('keys', json_build_array(result.storage_key)),
    job_key := 'delete-asset-object:' || p_asset_id,
    job_key_mode := 'replace',
    max_attempts := 10
  );

  select * into result from app_public.asset where id = p_asset_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.expire_asset_upload_internal(uuid) is 'Expires a pending upload: removes its bookkeeping row and tree node (which soft-deletes the asset) and enqueues deletion of any bytes that reached storage. Returns null when the asset already left `pending`, which makes it safe under races with finalization.';


create or replace function app_private.expire_asset_upload(
  p_asset_id uuid
) returns app_public.asset as $$
begin
  perform app_private.assert_permission('asset_write');
  return app_private.expire_asset_upload_internal(p_asset_id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.expire_asset_upload(uuid) is 'Expires a pending upload on behalf of the current user (abort/cancel). Requires asset_write.';

grant execute on function app_private.expire_asset_upload(uuid) to ":DB_ROLE_USER";


create or replace function app_private.start_asset_processing(
  p_asset_id uuid
) returns boolean as $$
declare
  v_updated int;
begin
  update app_public.asset
  set state = 'processing'
  where id = p_asset_id and state in ('uploaded', 'processing');

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.start_asset_processing(uuid) is 'Worker-only: claims an uploaded asset for metadata processing. Returns false when the asset is not in a processable state (job raced a deletion or failure).';


create or replace function app_private.finish_asset_processing(
  p_asset_id uuid,
  p_content_type text,
  p_width int,
  p_height int,
  p_duration_seconds double precision,
  p_exif jsonb,
  p_thumbhash text,
  p_sha256 text,
  p_classify boolean
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  if exists (select 1 from app_public.asset where id = p_asset_id and replaces_asset_id is not null) then
    return app_private.promote_asset_replacement(
      p_asset_id, p_content_type, p_width, p_height, p_duration_seconds, p_exif, p_thumbhash, p_sha256
    );
  end if;

  update app_public.asset
  set state = 'ready',
      content_type = coalesce(p_content_type, content_type),
      width = p_width,
      height = p_height,
      duration_seconds = p_duration_seconds,
      exif = p_exif,
      thumbhash = p_thumbhash,
      sha256 = p_sha256,
      classification_status = case when p_classify then 'pending' else 'skipped' end::app_public.asset_classification_status
  where id = p_asset_id and state = 'processing'
  returning * into result;

  if found and p_classify then
    perform graphile_worker.add_job(
      'classifyAsset',
      json_build_object('assetId', p_asset_id),
      job_key := 'classify-asset:' || p_asset_id,
      job_key_mode := 'replace',
      max_attempts := 3,
      -- Its own serial queue, after publishes: paid calls never hold both worker slots.
      queue_name := 'classify',
      priority := 10
    );
  end if;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.finish_asset_processing(uuid, text, int, int, double precision, jsonb, text, text, boolean) is 'Worker-only: stores extracted metadata and moves the asset to `ready`. The detected content type replaces the declared one. When p_classify is true the classification job is enqueued atomically with the transition; otherwise classification is marked skipped. A replacement upload never becomes `ready`: its file is promoted onto the asset it replaces, which is returned. Returns null when the asset is no longer `processing`.';


create or replace function app_private.set_asset_classification(
  p_asset_id uuid,
  p_alt_text text,
  p_tags text[],
  p_provider text,
  p_model text,
  p_status app_public.asset_classification_status
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  update app_public.asset
  set alt_text = coalesce(alt_text, p_alt_text),
      tags = case when cardinality(tags) = 0 then coalesce(p_tags, tags) else tags end,
      classification_provider = coalesce(p_provider, classification_provider),
      classification_model = coalesce(p_model, classification_model),
      classification_status = p_status,
      classified_at = case when p_status = 'completed' then now() else classified_at end
  where id = p_asset_id and classification_status = 'pending'
  returning * into result;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.set_asset_classification(uuid, text, text[], text, text, app_public.asset_classification_status) is 'Worker-only: records classification results. Never overwrites user-provided alt text or tags. Returns null when the asset no longer exists or no longer awaits classification, as after its file was replaced.';


create or replace function app_private.retry_asset_processing(
  p_asset_id uuid
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  update app_public.asset
  set state = 'uploaded', error_reason = null
  where id = p_asset_id
    and state = 'failed'
    and error_reason = 'processing_error'
    and size_bytes is not null
    and replaces_asset_id is null
  returning * into result;

  if not found then
    raise exception 'Asset % cannot be reprocessed', p_asset_id
      using errcode = 'BL002';
  end if;

  perform graphile_worker.add_job(
    'processAsset',
    json_build_object('assetId', p_asset_id),
    job_key := 'process-asset:' || p_asset_id,
    job_key_mode := 'replace',
    max_attempts := 3,
    queue_name := 'assets'
  );

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.retry_asset_processing(uuid) is 'Re-enqueues metadata processing for a failed asset whose bytes are still in storage (`processing_error`). Raises for validation failures whose bytes were deleted, for assets that never completed their upload and for replacement uploads, which are started again instead.';

grant execute on function app_private.retry_asset_processing(uuid) to ":DB_ROLE_USER";
--! EndIncluded functions/assets.sql
--! Included functions/reference-usages.sql
-- Definer: `ltree <@` is not leakproof, so under RLS subtree lookups cannot use the gist index.
create or replace function app_public.tree_node_usages(
  p_node_ids uuid[],
  p_dangling_only boolean default true
)
returns setof app_public.content_ref as $$
declare
  v_trees app_public.tree_kind[];
  v_tree app_public.tree_kind;
  v_paths ltree[];
  v_dangling_only boolean := coalesce(p_dangling_only, true);
  v_documents uuid[];
  v_assets uuid[];
begin
  perform app_private.assert_permission('content_read');

  select array_agg(distinct n.tree), array_agg(n.path) into v_trees, v_paths
  from app_private.content_tree_node n
  where n.id = any (p_node_ids);

  if cardinality(v_trees) > 1 then
    raise exception 'pNodeIds takes the nodes of one tree' using errcode = 'BL013';
  end if;
  v_tree := v_trees[1];
  if v_tree is null then
    return;
  end if;
  if v_tree = 'asset' then
    perform app_private.assert_permission('asset_read');
    select array_agg(distinct t.asset_id) into v_assets
    from app_public.asset_tree t
    where t.path <@ any (v_paths) and t.asset_id is not null
      and not (v_dangling_only and exists (
        select 1 from app_public.asset_tree o
        where o.asset_id = t.asset_id and not o.path <@ any (v_paths)
      ));
  else
    select array_agg(distinct t.document_id) into v_documents
    from app_private.content_tree_node t
    where t.tree = v_tree and t.path <@ any (v_paths) and t.document_id is not null
      and not (v_dangling_only and exists (
        select 1 from app_private.content_tree_node o
        where o.document_id = t.document_id
          and not (o.tree = v_tree and o.path <@ any (v_paths))
      ));
  end if;

  if v_assets is null and v_documents is null then
    return;
  end if;

  -- Dynamic so each call plans with the actual arrays; a cached generic plan cannot hash them.
  return query execute
    'select ref.*
     from app_public.content_ref ref
     left join app_public.document_variant v on v.id = ref.variant_id
     left join app_public.document doc on doc.id = v.document_id
     left join app_public.collection_item src on src.id = ref.source_item_id
     where (ref.asset_id = any ($1) or ref.document_id = any ($2))
       and (
         (doc.deleted_at is null and doc.id is not null and not doc.id = any ($2))
         or (src.id is not null and src.deleted_at is null)
       )
     order by ref.variant_id, ref.source_item_id, ref.id'
  using coalesce(v_assets, '{}'), coalesce(v_documents, '{}');
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_public.tree_node_usages(uuid[], boolean) is 'The references to the given nodes of one tree (with their subtrees) from documents outside them and from collection items, none of them deleted, ordered by referencing variant or collection item; with `pDanglingOnly` (default, also for null) only those a delete of all these nodes would break. Unknown nodes are ignored and nodes of several trees fail with `BL013`; requires `content_read`, plus `asset_read` for asset nodes.';

grant execute on function app_public.tree_node_usages(uuid[], boolean) to ":DB_ROLE_USER";
--! EndIncluded functions/reference-usages.sql

--! split: 19-restore.sql
create table app_private.pending_content_restore (
  variant_id uuid primary key references app_public.document_variant(id) on delete cascade,
  -- Deferred: a document delete reaches this row and its history on separate cascade paths.
  history_id uuid not null references app_public.document_publish_history(id) deferrable initially deferred,
  created_at timestamptz not null default now()
);

comment on table app_private.pending_content_restore is 'The publish history snapshot each queued room reload still has to load; history pruning keeps these rows until the reload ran.';

create table app_private.purged_tree_node (
  tree      app_public.tree_kind not null,
  node_id   uuid not null,
  purged_at timestamptz not null default now(),
  purged_by text references app_auth."user"(id) on delete set null,
  primary key (tree, node_id)
);

comment on table app_private.purged_tree_node is 'Trash entries deleted permanently: the trash and restores skip these nodes. Template and asset rows are dropped by the audit pruner together with the deletion records they hide; page and symbol rows stay, since publish operations are never pruned.';

--! Included functions/restore-sources.sql
create or replace view app_private.tree_deletion_audit as
  select 'template'::app_public.tree_kind as tree, l.entity_id, l.id as audit_id, l.user_id, l.created_at,
         d.parent_id, d.slug, d.slug_path, d.name, d.node_type, d.order_index, d.document_id as ref_id
  from app_public.audit_log l
  join app_public.audit_template_detail d on d.audit_id = l.id
  where l.entity_type = 'template' and l.action = 'TEMPLATE_DELETED'
  union all
  select 'asset', l.entity_id, l.id, l.user_id, l.created_at,
         d.parent_id, d.slug, d.slug_path, d.name, d.node_type, d.order_index, d.asset_id
  from app_public.audit_log l
  join app_public.audit_asset_detail d on d.audit_id = l.id
  where l.entity_type = 'asset' and l.action = 'ASSET_DELETED';


-- Deletion rows the trash can still restore from survive the retention window:
-- the node is absent from its tree, was not purged, and a leaf still has its asset or document.
create or replace function app_private.prune_audit_log(p_days int) returns int
language sql volatile as $$
  with pruned as (
    delete from app_public.audit_log l
    where l.created_at < now() - make_interval(days => p_days)
      and l.id not in (
        select a.audit_id from app_private.tree_deletion_audit a
        where not exists (select 1 from app_public.template_tree t where a.tree = 'template' and t.id = a.entity_id)
          and not exists (select 1 from app_public.asset_tree t where a.tree = 'asset' and t.id = a.entity_id)
          and not exists (select 1 from app_private.purged_tree_node p where p.tree = a.tree and p.node_id = a.entity_id)
          and (
            a.node_type = 'folder'
            or exists (select 1 from app_public.asset x where a.tree = 'asset' and x.id = a.ref_id)
            or exists (select 1 from app_public.document x where a.tree = 'template' and x.id = a.ref_id)
          )
      )
    returning 1
  ), forgotten as (
    -- A purged node's deletion rows are older than its purge, so they are gone by now.
    delete from app_private.purged_tree_node
    where tree in ('template', 'asset')
      and purged_at < now() - make_interval(days => p_days)
  )
  select count(*)::int from pruned
$$;

comment on function app_private.prune_audit_log(int) is 'Worker-only: deletes audit rows older than the given number of days, keeping the deletion rows the trash still restores from, and forgets purged trash entries of the same age. Returns the number of audit rows removed.';

create or replace function app_private.restore_sources(
  p_tree app_public.tree_kind
) returns table (
  target_id  uuid,
  src        jsonb,
  operation  text,
  op_id      uuid,
  created_by text,
  deleted_at timestamptz
) language plpgsql stable security definer set search_path = pg_catalog, public as $$
begin
  if p_tree in ('template', 'asset') then
    return query
      select distinct on (a.entity_id)
        a.entity_id,
        jsonb_build_object(
          'parent_id',   a.parent_id,
          'slug',        a.slug,
          'slug_path',   a.slug_path,
          'name',        a.name,
          'node_type',   a.node_type,
          case when p_tree = 'asset' then 'asset_id' else 'document_id' end, a.ref_id,
          'order_index', a.order_index
        ),
        'delete'::text, a.audit_id, a.user_id, a.created_at
      from app_private.tree_deletion_audit a
      where a.tree = p_tree
        and not exists (
          select 1 from app_private.purged_tree_node p
          where p.tree = p_tree and p.node_id = a.entity_id
        )
      order by a.entity_id, a.created_at desc, a.audit_id desc;
    return;
  end if;

  return query
    select distinct on (po.target_id)
      po.target_id,
      coalesce(po.expected_prior_state, po.payload),
      po.operation::text,
      po.id,
      po.created_by,
      case when po.operation = 'delete' then po.created_at else po.updated_at end
    from app_public.publish_operation po
    where po.tree = p_tree::text::app_public.publish_tree_kind
      and po.operation in ('delete', 'add')
      and coalesce(po.expected_prior_state, po.payload) ? 'slug'
      and not exists (
        select 1 from app_private.purged_tree_node p
        where p.tree = p_tree and p.node_id = po.target_id
      )
    -- Newest publish wins; within one publish a delete op is the truth unless
    -- a restore skipped it, then the add op carries the folded final state.
    order by po.target_id, po.publish_id desc,
      (po.operation = 'delete' and po.status <> 'skipped') desc,
      (po.operation = 'add') desc,
      po.id desc;
end;
$$;


-- The tree filter lives here so untouched branches are pruned before they scan.
create or replace function app_private.deleted_node_sources(
  p_trees app_public.tree_kind[]
) returns table (
  tree          app_public.tree_kind,
  target_id     uuid,
  src           jsonb,
  slug_path     text,
  operation     text,
  op_id         uuid,
  created_by    text,
  deleted_at    timestamptz,
  was_published boolean
) language sql stable security definer set search_path = pg_catalog, public as $$
  select 'document'::app_public.tree_kind, s.target_id, s.src,
         case when s.src->>'node_type' = 'document'
           then coalesce((app_public.publish_operation_deleted_node(po)).slug_path, s.src->>'slug_path', s.src->>'slug')
         end,
         s.operation, s.op_id, s.created_by, s.deleted_at,
         po.deleted_subtree_snapshot is not null
  from app_private.restore_sources('document') s
  join app_public.publish_operation po on po.id = s.op_id
  where (p_trees is null or 'document' = any(p_trees))
    and not exists (select 1 from app_public.document_tree t where t.id = s.target_id)

  union all

  select 'symbol', s.target_id, s.src, s.src->>'slug',
         s.operation, s.op_id, s.created_by, s.deleted_at, false
  from app_private.restore_sources('symbol') s
  where (p_trees is null or 'symbol' = any(p_trees))
    and not exists (select 1 from app_public.symbol_tree t where t.id = s.target_id)

  union all

  select 'template', s.target_id, s.src, s.src->>'slug_path',
         s.operation, s.op_id, s.created_by, s.deleted_at, false
  from app_private.restore_sources('template') s
  where (p_trees is null or 'template' = any(p_trees))
    and not exists (select 1 from app_public.template_tree t where t.id = s.target_id)

  union all

  select 'asset', s.target_id, s.src, s.src->>'slug_path',
         s.operation, s.op_id, s.created_by, s.deleted_at, false
  from app_private.restore_sources('asset') s
  where (p_trees is null or 'asset' = any(p_trees))
    and not exists (select 1 from app_public.asset_tree t where t.id = s.target_id)
$$;


create or replace function app_private.nodeless_trash_documents() returns setof app_public.document
language sql stable as $$
  select d.*
  from app_public.document d
  where d.deleted_at is not null
    and not exists (
      select 1
      from app_private.deleted_node_sources(array['document', 'symbol', 'template']::app_public.tree_kind[]) s
      where s.src->>'document_id' = d.id::text
    )
$$;

comment on function app_private.nodeless_trash_documents() is 'Soft-deleted documents no trash entry of any content tree names, deleted outside a user session. The page trash lists them without a node.';


create or replace function app_private.trash_entry_live(
  p_tree app_public.tree_kind,
  p_node_id uuid,
  p_document_id uuid
) returns boolean
language sql stable as $$
  select p_tree <> 'asset' and (
    exists (select 1 from app_public.published_tree t where t.id = p_node_id)
    or exists (select 1 from app_public.published_tree t where t.document_id = p_document_id)
    or exists (select 1 from app_public.published_symbol_tree t where t.id = p_node_id)
    or exists (select 1 from app_public.published_symbol_tree t where t.document_id = p_document_id)
    or (p_tree = 'symbol' and exists (
      select 1 from app_public.document_variant v
      where v.document_id = p_document_id and v.published_data is not null
    ))
    or exists (
      select 1
      from app_public.publish_operation po
      join app_public.publish p on p.id = po.publish_id
      where p.status in ('pending', 'applying')
        and po.tree in ('document', 'symbol')
        and po.target_id = any (
          array[p_node_id]
          || array(select v.id from app_public.document_variant v where v.document_id = p_document_id)
        )
    )
  )
$$;

comment on function app_private.trash_entry_live(app_public.tree_kind, uuid, uuid) is 'Whether a trashed page, symbol or template is still live: a published tree holds its node or document, a symbol still has published content, or a submitted publish has an operation on it. The document counts wherever it is published, since deleting it removes those rows too. Null ids match nothing.';
--! EndIncluded functions/restore-sources.sql
--! Included functions/restore.sql
-- Asset leaves are re-linked only while the asset is still `ready`; purged or
-- expired ones drop out of the manifest instead of failing the restore, as do
-- leaves whose document was deleted permanently.
create or replace function app_private.restore_source_available(
  p_tree app_public.tree_kind,
  p_src jsonb
) returns boolean as $$
  select p_src->>'node_type' = 'folder'
    or case when p_tree = 'asset'
      then exists (
        select 1 from app_public.asset a
        where a.id = nullif(p_src->>'asset_id', '')::uuid and a.state = 'ready'
      )
      else exists (
        select 1 from app_public.document d
        where d.id = nullif(p_src->>'document_id', '')::uuid
      )
    end
$$ language sql stable security definer set search_path = pg_catalog, public;

-- Parents-first manifest of the node and the descendants deleted together
-- with it (same deletion timestamp), so a cascade restores as a unit while
-- children trashed on their own earlier stay in the trash. The trail guards
-- against parent cycles left behind by restore + move + delete sequences.
create or replace function app_private.restore_manifest(
  p_tree app_public.tree_kind,
  p_node_id uuid
) returns jsonb as $$
declare
  v_manifest jsonb;
begin
  with recursive
  src as (
    select s.target_id, s.src, s.deleted_at from app_private.restore_sources(p_tree) s
  ),
  closure as (
    select s.target_id, s.src, s.deleted_at, 0 as depth, array[s.target_id] as trail
    from src s
    where s.target_id = p_node_id
      and app_private.restore_source_available(p_tree, s.src)
    union all
    select c.target_id, c.src, t.deleted_at, t.depth + 1, t.trail || c.target_id
    from src c
    join closure t on nullif(c.src->>'parent_id', '')::uuid = t.target_id
    where c.deleted_at = t.deleted_at
      and c.target_id <> all(t.trail)
      and app_private.restore_source_available(p_tree, c.src)
  )
  select jsonb_agg(jsonb_build_object('id', target_id, 'src', src) order by depth, target_id)
  into v_manifest
  from closure;

  -- Fallback: a document page deleted with no recorded op (e.g. a cascade by a
  -- session with no user id) that still has its published_tree mirror row.
  if v_manifest is null and p_tree = 'document' then
    select jsonb_build_array(jsonb_build_object(
      'id', pt.id,
      'src', jsonb_build_object(
        'parent_id',   pt.parent_id,
        'slug',        pt.slug,
        'name',        pt.name,
        'type',        pt.type,
        'node_type',   pt.node_type,
        'order_index', pt.order_index,
        'document_id', pt.document_id
      )
    ))
    into v_manifest
    from app_public.published_tree pt
    where pt.id = p_node_id;
  end if;

  return v_manifest;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;


create or replace function app_private.is_unpublished(p_variant_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce((
    select h.action = 'unpublish' and exists (
      select 1 from app_public.publish_operation po
      where po.publish_id = h.publish_id
        and po.target_id = p_variant_id
        and po.operation = 'unpublish'
        and po.status = 'applied'
    )
    from app_public.document_publish_history h
    where h.variant_id = p_variant_id
    order by h.created_at desc, h.id desc
    limit 1
  ), false)
$$;

comment on function app_private.is_unpublished(uuid) is 'True if a variant was last taken offline by unpublishing it, rather than by deleting its page or symbol.';


create or replace function app_private.requeue_offline_variants(
  p_tree app_public.publish_tree_kind,
  p_document_id uuid
) returns void
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.append_to_current_publish(p_tree, 'publish_content', v.id, '{}'::jsonb, null)
  from app_public.document_variant v
  where v.document_id = p_document_id
    and v.published_data is null
    and v.current_content is not null
    and exists (select 1 from app_public.document_publish_history h where h.variant_id = v.id)
    and not app_private.is_unpublished(v.id)
$$;

comment on function app_private.requeue_offline_variants(app_public.publish_tree_kind, uuid) is 'Queues the content of every variant that went offline with the published delete of a node, so publishing its restore brings them all back. Variants unpublished on their own before stay offline.';


create or replace function app_private.restore_deleted_node_impl(
  p_node_id uuid,
  p_tree app_public.tree_kind,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false,
  p_new_name text default null
) returns uuid as $$
declare
  v_table regclass := format('app_public.%s_tree', p_tree)::regclass;
  v_permission app_public.permission := case when p_tree = 'asset' then 'asset_write' else 'content_write' end;
  v_exists boolean;
  v_manifest jsonb;
  v_entry jsonb;
  v_src jsonb;
  v_id uuid;
  v_parent uuid;
  v_slug text;
  v_name text;
  v_type text;
  v_node_type text;
  v_ref uuid;
  v_synced_variant uuid;
  v_ref_column text := case when p_tree = 'asset' then 'asset_id' else 'document_id' end;
  v_order text;
  v_is_root boolean;
  v_parent_live boolean;
  v_draft uuid;
  v_ids uuid[] := '{}';
begin
  perform app_private.assert_permission(v_permission);

  perform app_private.lock_tree(v_table, p_shared => true);
  execute format('select exists(select 1 from %s where id = $1)', v_table)
    into v_exists using p_node_id;
  if v_exists then
    raise exception 'Tree node % is already present (not deleted)', p_node_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  v_manifest := app_private.restore_manifest(p_tree, p_node_id);
  if v_manifest is null then
    raise exception 'No restore source found for node %', p_node_id
      using errcode = 'no_data_found';
  end if;

  perform set_config('app.tree_events_deferred', 'on', true);

  for v_entry in select * from jsonb_array_elements(v_manifest)
  loop
    v_id := (v_entry->>'id')::uuid;

    execute format('select exists(select 1 from %s where id = $1)', v_table)
      into v_exists using v_id;
    if v_exists then
      continue;
    end if;

    v_src := v_entry->'src';
    v_is_root := (v_id = p_node_id);

    v_parent := case
      when v_is_root and p_restore_to_root then null
      when v_is_root and p_target_parent_id is not null then p_target_parent_id
      else nullif(v_src->>'parent_id', '')::uuid
    end;
    v_slug := case
      when v_is_root and p_new_slug is not null then p_new_slug
      else v_src->>'slug'
    end;
    v_name := case
      when v_is_root and p_new_name is not null then p_new_name
      else coalesce(v_src->>'name', '')
    end;
    v_node_type := coalesce(v_src->>'node_type', 'document');
    v_ref := nullif(v_src->>v_ref_column, '')::uuid;
    v_order := coalesce(v_src->>'order_index', 'a0');

    if v_is_root and v_parent is not null then
      execute format('select exists(select 1 from %s where id = $1)', v_table)
        into v_parent_live using v_parent;
      if not v_parent_live then
        raise exception 'Parent % of restored node % no longer exists; pass a target parent', v_parent, p_node_id
          using errcode = 'foreign_key_violation';
      end if;
    end if;

    if p_tree = 'document' then
      v_type := v_src->>'type';
      perform app_private.add_document_node_with_id_impl(
        v_id, v_parent, v_slug, v_node_type::app_public.document_tree_node_type,
        v_ref, v_order, v_name, v_type, v_src->>'icon'
      );
    else
      perform app_private.add_tree_node_with_id_impl(
        v_table, v_id, v_parent, v_slug, v_ref, v_order, v_node_type, v_name,
        p_ref_column => v_ref_column, p_permission => v_permission,
        p_icon => v_src->>'icon'
      );
      -- Symbol inserts queue no publish_content (see symbol_tree_publish_op_trigger).
      if p_tree = 'symbol' then
        v_synced_variant := app_private.synced_baseline_variant_id(v_ref);
        if v_synced_variant is not null and not app_private.is_unpublished(v_synced_variant) then
          perform app_private.append_to_current_publish(
            'symbol', 'publish_content', v_synced_variant, '{}'::jsonb, null
          );
        end if;
      end if;
    end if;

    if p_tree in ('document', 'symbol') then
      perform app_private.requeue_offline_variants(p_tree::text::app_public.publish_tree_kind, v_ref);
    end if;

    v_ids := v_ids || v_id;
  end loop;

  -- Drop any still-pending delete op for the restored nodes so the draft does
  -- not re-delete them. No-op for the add-then-delete case (no delete op) and
  -- for already-applied deletes (the re-insert queued a fresh add instead).
  -- Templates and assets never publish, so they must not materialise a draft.
  if p_tree in ('document', 'symbol') then
    v_draft := app_private.get_or_create_current_publish();
    if v_draft is not null then
      update app_public.publish_operation
      set status = 'skipped',
          error_reason = 'superseded by restore',
          updated_at = now()
      where publish_id = v_draft
        and tree = p_tree::text::app_public.publish_tree_kind
        and operation = 'delete'
        and status = 'pending'
        and target_id = any(v_ids);
    end if;
  end if;

  perform set_config('app.tree_events_deferred', '', true);
  perform pg_notify(
    format('%s_tree:all', p_tree),
    json_build_object('event', 'subtree', 'id', p_node_id)::text
  );

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.restore_deleted_node_impl(uuid, app_public.tree_kind, uuid, text, boolean, text) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_tree_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false,
  p_new_name text default null
) returns app_public.document_tree as $$
declare
  result app_public.document_tree;
begin
  perform app_private.restore_deleted_node_impl(
    p_node_id, 'document', p_target_parent_id, p_new_slug, p_restore_to_root, p_new_name
  );
  select * into result from app_public.document_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.restore_deleted_tree_node(uuid, uuid, text, boolean, text) is 'Restores a deleted page node or folder and its subtree, re-creating the rows with their original ids; relinking clears the documents'' soft-delete marker. Pass `targetParentId` to re-home when the original parent is gone, `newSlug` on a slug collision, `newName` on a folder-name collision, or `restoreToRoot` to re-home at the top level.';

grant execute on function app_public.restore_deleted_tree_node(uuid, uuid, text, boolean, text) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_symbol_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false,
  p_new_name text default null
) returns app_public.symbol_tree as $$
declare
  result app_public.symbol_tree;
begin
  perform app_private.restore_deleted_node_impl(
    p_node_id, 'symbol', p_target_parent_id, p_new_slug, p_restore_to_root, p_new_name
  );
  select * into result from app_public.symbol_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.restore_deleted_symbol_node(uuid, uuid, text, boolean, text) is 'Restores a deleted symbol node or folder and its subtree, relinking the surviving documents. Same `targetParentId` / `newSlug` / `restoreToRoot` semantics as `restoreDeletedTreeNode`.';

grant execute on function app_public.restore_deleted_symbol_node(uuid, uuid, text, boolean, text) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_template_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false,
  p_new_name text default null
) returns app_public.template_tree as $$
declare
  result app_public.template_tree;
begin
  perform app_private.restore_deleted_node_impl(
    p_node_id, 'template', p_target_parent_id, p_new_slug, p_restore_to_root, p_new_name
  );
  select * into result from app_public.template_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.restore_deleted_template_node(uuid, uuid, text, boolean, text) is 'Restores a deleted template node or folder and its subtree from the deletion audit log, relinking the surviving documents. Same `targetParentId` / `newSlug` / `restoreToRoot` semantics as `restoreDeletedTreeNode`.';

grant execute on function app_public.restore_deleted_template_node(uuid, uuid, text, boolean, text) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_asset_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false,
  p_new_name text default null
) returns app_public.asset_tree as $$
declare
  result app_public.asset_tree;
begin
  perform app_private.restore_deleted_node_impl(
    p_node_id, 'asset', p_target_parent_id, p_new_slug, p_restore_to_root, p_new_name
  );
  select * into result from app_public.asset_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.restore_deleted_asset_node(uuid, uuid, text, boolean, text) is 'Restores a deleted asset node or folder and its subtree from the deletion audit log; re-linking clears the assets'' soft-delete marker. Assets already deleted permanently are skipped. Requires `asset_write`. Same `targetParentId` / `newSlug` / `restoreToRoot` semantics as `restoreDeletedTreeNode`.';

grant execute on function app_public.restore_deleted_asset_node(uuid, uuid, text, boolean, text) to ":DB_ROLE_USER";


create or replace function app_public.revert_publish_operation(
  p_op_id uuid
) returns app_public.document_tree as $$
declare
  v_op app_public.publish_operation;
  v_before jsonb;
  result app_public.document_tree;
begin
  perform app_private.assert_content_write();

  select * into v_op from app_public.publish_operation where id = p_op_id;
  if v_op.id is null then
    raise exception 'Publish operation % not found', p_op_id using errcode = 'no_data_found';
  end if;
  if v_op.tree <> 'document' then
    raise exception 'Operation % is not a document-tree op', p_op_id;
  end if;

  v_before := v_op.before_tree_state;
  if v_before is null then
    raise exception 'Operation % has no captured prior state to revert to', p_op_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  case v_op.operation
    when 'rename_slug' then
      perform app_public.rename_tree_node_slug(v_op.target_id, v_before->>'slug');
    when 'move' then
      perform app_public.move_tree_node(
        v_op.target_id, nullif(v_before->>'parent_id', '')::uuid, v_before->>'order_index'
      );
    when 'update_metadata' then
      perform app_public.rename_tree_node_name(v_op.target_id, coalesce(v_before->>'name', ''));
      update app_public.document_tree
      set type = v_before->>'type', icon = v_before->>'icon', updated_at = now()
      where id = v_op.target_id;
    else
      raise exception 'Operation % (%) cannot be reverted', p_op_id, v_op.operation;
  end case;

  select * into result from app_public.document_tree where id = v_op.target_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.revert_publish_operation(uuid) is 'Reverts an applied document-tree move / rename_slug / update_metadata operation, queuing the inverse operation into the draft.';

grant execute on function app_public.revert_publish_operation(uuid) to ":DB_ROLE_USER";


create or replace function app_public.revert_symbol_publish_operation(
  p_op_id uuid
) returns app_public.symbol_tree as $$
declare
  v_op app_public.publish_operation;
  v_before jsonb;
  result app_public.symbol_tree;
begin
  perform app_private.assert_content_write();

  select * into v_op from app_public.publish_operation where id = p_op_id;
  if v_op.id is null then
    raise exception 'Publish operation % not found', p_op_id using errcode = 'no_data_found';
  end if;
  if v_op.tree <> 'symbol' then
    raise exception 'Operation % is not a symbol-tree op', p_op_id;
  end if;

  v_before := v_op.before_tree_state;
  if v_before is null then
    raise exception 'Operation % has no captured prior state to revert to', p_op_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  case v_op.operation
    when 'rename_slug' then
      perform app_public.rename_symbol_node_slug(v_op.target_id, v_before->>'slug');
    when 'move' then
      perform app_public.move_symbol_node(
        v_op.target_id, nullif(v_before->>'parent_id', '')::uuid, v_before->>'order_index'
      );
    when 'update_metadata' then
      perform app_public.update_symbol_node(
        v_op.target_id, coalesce(v_before->>'name', ''), null, v_before->>'icon'
      );
    else
      raise exception 'Operation % (%) cannot be reverted', p_op_id, v_op.operation;
  end case;

  select * into result from app_public.symbol_tree where id = v_op.target_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.revert_symbol_publish_operation(uuid) is 'Reverts an applied symbol-tree operation, queuing the inverse operation into the draft.';

grant execute on function app_public.revert_symbol_publish_operation(uuid) to ":DB_ROLE_USER";


create or replace function app_public.restore_document_content(
  p_history_id uuid,
  p_variant_id uuid default null
) returns app_public.document_variant as $$
declare
  v_hist app_public.document_publish_history;
  v_target_variant uuid;
  result app_public.document_variant;
begin
  perform app_private.assert_content_write();

  select * into v_hist from app_public.document_publish_history where id = p_history_id for key share;
  if v_hist.id is null then
    raise exception 'Publish history % not found', p_history_id using errcode = 'no_data_found';
  end if;
  if v_hist.action <> 'publish' or v_hist.data is null then
    raise exception 'Publish history % has no restorable content (unpublish entry)', p_history_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  if p_variant_id is not null then
    perform 1 from app_public.document_variant
    where id = p_variant_id and document_id = v_hist.document_id;
    if not found then
      raise exception 'Variant % does not belong to document %', p_variant_id, v_hist.document_id
        using errcode = 'object_not_in_prerequisite_state';
    end if;
  end if;

  v_target_variant := coalesce(p_variant_id, v_hist.variant_id);
  if v_target_variant is null then
    raise exception 'Publish history % has no variant to restore into', p_history_id
      using errcode = 'BL001';
  end if;

  update app_public.document_variant
  set data = v_hist.data,
      current_content = v_hist.content,
      current_metadata = v_hist.metadata,
      content_hash = null,
      updated_at = now()
  where id = v_target_variant;

  perform app_private.sync_variant_refs(v_target_variant, v_hist.ref_kinds, v_hist.ref_ids);

  perform app_public.queue_variant_publish_content(v_target_variant);

  insert into app_private.pending_content_restore (variant_id, history_id)
  values (v_target_variant, v_hist.id)
  on conflict (variant_id) do update
    set history_id = excluded.history_id, created_at = now();

  perform graphile_worker.add_job(
    'forceReloadRoom',
    json_build_object(
      'variantId', v_target_variant,
      'documentId', v_hist.document_id,
      'historyId', v_hist.id,
      'actor', app_private.current_actor_json()
    ),
    -- A running job is not replaced, so restores run in turn and the last one queued lands last.
    queue_name := 'force-reload-room',
    job_key := 'force-reload-room:' || v_target_variant,
    job_key_mode := 'replace'
  );

  select * into result from app_public.document_variant where id = v_target_variant;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.restore_document_content(uuid, uuid) is 'Restores a document variant''s content to a previously published version. When the history entry''s original variant was deleted, `pVariantId` selects which existing variant to restore into.';

grant execute on function app_public.restore_document_content(uuid, uuid) to ":DB_ROLE_USER";
--! EndIncluded functions/restore.sql
--! Included functions/orphaned-documents.sql
create or replace function app_public.orphaned_documents(
  p_trees app_public.tree_kind[] default null
) returns setof app_public.orphaned_document
language sql stable security definer set search_path = pg_catalog, public as $$
  with sources as (
    select * from app_private.deleted_node_sources(p_trees)
  )
  select * from (
    (
    select distinct on (s.tree, coalesce(d.id, a.id, s.target_id))
      d.id as document_id,
      coalesce(d.deleted_at, a.deleted_at, s.deleted_at) as deleted_at,
      app_private.baseline_variant_id(d.id) as baseline_variant_id,
      s.target_id as node_id,
      coalesce(nullif(s.src->>'name', ''), a.original_filename) as last_known_name,
      s.slug_path as last_known_slug_path,
      s.tree,
      s.was_published,
      s.operation as source_kind,
      s.op_id as source_op_id,
      s.created_by as deleted_by,
      nullif(s.src->>'parent_id', '')::uuid as parent_node_id,
      coalesce(s.src->>'node_type', s.tree::text) as node_type
    from sources s
    left join app_public.document d
      on s.tree <> 'asset' and d.id = nullif(s.src->>'document_id', '')::uuid
    left join app_public.asset a
      on s.tree = 'asset' and a.id = nullif(s.src->>'asset_id', '')::uuid
    where (
        s.src->>'node_type' = 'folder'
        or d.deleted_at is not null
        or (a.deleted_at is not null and a.state = 'ready')
      )
      and (
        (s.tree = 'asset' and (select app_public.has_permission('asset_read')))
        or (s.tree <> 'asset' and (select app_public.has_permission('content_read')))
      )
    order by s.tree, coalesce(d.id, a.id, s.target_id), s.deleted_at desc, s.op_id desc
    )

    union all

    -- Soft-deleted with no recorded op (deleted outside a user session):
    -- listed for visibility, but there is no node to restore.
    select d.id, d.deleted_at, app_private.baseline_variant_id(d.id),
      null, null, null, null, false, null, null, null, null, 'document'
    from app_private.nodeless_trash_documents() d
    where (p_trees is null or 'document' = any(p_trees))
      and (select app_public.has_permission('content_read'))
  ) orphans
  -- document_id breaks ties so cursor pages stay stable for rows without a node.
  order by deleted_at desc nulls last, last_known_slug_path nulls last, node_id, document_id;
$$;

comment on function app_public.orphaned_documents(app_public.tree_kind[]) is 'Deleted tree items with their last-known identity: soft-deleted documents and assets plus deleted folders of every tree, restored ones excluded. `nodeId` is the original tree-node id and the handle taken by the restore and purge mutations. Page and symbol rows come from publish operations; template and asset rows from the deletion audit log. `trees` limits the result to the given trees.';

grant execute on function app_public.orphaned_documents(app_public.tree_kind[]) to ":DB_ROLE_USER";


create or replace function app_public.orphaned_document_is_live(o app_public.orphaned_document) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select app_public.has_permission('content_read')
    and app_private.trash_entry_live(coalesce(o.tree, 'document'), o.node_id, o.document_id)
$$;

comment on function app_public.orphaned_document_is_live(app_public.orphaned_document) is 'True while the entry is still live because its deletion is not published yet. Such an entry cannot be deleted permanently. Always false for assets.';

grant execute on function app_public.orphaned_document_is_live(app_public.orphaned_document) to ":DB_ROLE_USER";

-- Picks the trash entry's source row like restore_sources, by document instead of node.
create or replace function app_public.document_deleted_name(d app_public.document)
returns text stable security definer set search_path = pg_catalog, public
begin atomic
  select coalesce(
    (
      select coalesce(po.expected_prior_state, po.payload)->>'name'
      from app_public.publish_operation po
      where po.document_ref = d.id
        and po.operation in ('delete', 'add')
        and coalesce(po.expected_prior_state, po.payload) ? 'slug'
      order by po.publish_id desc,
        (po.operation = 'delete' and po.status <> 'skipped') desc,
        (po.operation = 'add') desc,
        po.id desc
      limit 1
    ),
    (
      select a.name from app_private.tree_deletion_audit a
      where a.tree = 'template' and a.ref_id = d.id
      order by a.created_at desc, a.audit_id desc
      limit 1
    )
  )
  where d.deleted_at is not null and (select app_public.has_permission('content_read'));
end;

comment on function app_public.document_deleted_name(app_public.document) is 'The name the document had in its tree when it moved to the trash. Null while a tree node holds it, and for callers without `content_read`.';

grant execute on function app_public.document_deleted_name(app_public.document) to ":DB_ROLE_USER";
--! EndIncluded functions/orphaned-documents.sql
--! Included functions/trash-purge.sql
create or replace function app_private.enqueue_object_deletion(p_keys text[]) returns void
language plpgsql volatile as $$
begin
  perform graphile_worker.add_job(
    'deleteAssetObjects',
    json_build_object('keys', chunk.keys),
    max_attempts => 10
  )
  from (
    select json_agg(k.key) as keys
    from unnest(p_keys) with ordinality as k(key, n)
    group by (k.n - 1) / 1000
  ) chunk;
end;
$$;

comment on function app_private.enqueue_object_deletion(text[]) is 'Queues the removal of storage objects, 1000 keys per job. Runs in the transaction that deletes their rows, so a crash cannot separate the two.';


create or replace function app_private.asset_upload_settled(a app_public.asset) returns boolean
language sql stable as $$
  select a.state in ('ready', 'failed', 'expired')
     and (app_public.asset_replacement_upload(a)).id is null
$$;

comment on function app_private.asset_upload_settled(app_public.asset) is 'False while the upload of the asset''s file, or of a file replacing it, is still running. Such an asset cannot be purged yet.';


-- Locking the victims re-checks deleted_at, so an asset re-linked by a racing restore is kept.
create or replace function app_private.purge_assets(
  p_asset_ids uuid[] default null,
  p_deleted_before timestamptz default null
) returns integer
language plpgsql volatile as $$
declare
  v_ids uuid[];
  v_keys text[];
begin
  if p_asset_ids is null and p_deleted_before is null then
    raise exception 'purge_assets needs asset ids or a deletion cutoff';
  end if;

  select array_agg(victim.id) into v_ids
  from (
    select a.id
    from app_public.asset a
    where a.deleted_at is not null
      and app_private.asset_upload_settled(a)
      and (p_asset_ids is null or a.id = any(p_asset_ids))
      and (p_deleted_before is null or a.deleted_at < p_deleted_before)
    for update
  ) victim;

  select array_agg(key) into v_keys from app_private.asset_storage_keys(v_ids) key;
  delete from app_public.asset where id = any(v_ids);

  perform app_private.enqueue_object_deletion(v_keys);
  return coalesce(cardinality(v_ids), 0);
end;
$$;

comment on function app_private.purge_assets(uuid[], timestamptz) is 'Removes soft-deleted assets whose upload pipeline has settled, limited to the given ids and/or to those deleted before the cutoff, with their versions and replacement uploads, and queues the removal of every storage object they held. An asset whose replacement is still in flight waits for a later run. Returns the number of assets removed.';


create or replace function app_private.trash_closure(
  p_tree app_public.tree_kind,
  p_node_id uuid
) returns table (node_id uuid, src jsonb, listed boolean, slug_path text, deleted_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public as $$
  with recursive trash as (
    select s.target_id, s.src, s.slug_path, s.deleted_at,
           row_number() over (
             partition by coalesce(nullif(s.src->>'asset_id', ''), nullif(s.src->>'document_id', ''), s.target_id::text)
             order by s.deleted_at desc, s.op_id desc
           ) = 1 as listed
    from app_private.deleted_node_sources(array[p_tree]) s
  ), closure as (
    select t.target_id from trash t where t.target_id = p_node_id
    union
    select c.target_id from trash c
    join closure p on nullif(c.src->>'parent_id', '')::uuid = p.target_id
  )
  select t.target_id, t.src, t.listed, t.slug_path, t.deleted_at from trash t
  where p_node_id is null or t.target_id in (select c.target_id from closure c)
$$;

comment on function app_private.trash_closure(app_public.tree_kind, uuid) is 'A trashed node with every trashed node below it, whenever each was deleted; the whole trash of the tree for a null node. `listed` is false for a node whose asset or document was deleted again later under another node, which is where the trash lists it. Empty when the node is not in the trash.';


create or replace function app_private.purge_asset_trash(p_node_id uuid) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_actor text := app_private.actor_user_id();
  v_nodes integer;
  v_held integer;
  v_assets uuid[];
begin
  perform app_private.assert_permission('asset_write');
  -- Restores share this lock, so none runs between reading the trash and purging it.
  perform app_private.lock_tree('app_public.asset_tree');

  with recursive closure as materialized (
    select c.node_id, c.src, c.listed, a.id as asset_id, a.original_filename,
           nullif(c.src->>'parent_id', '')::uuid as parent_id,
           c.listed and a.id is not null and not app_private.asset_upload_settled(a) as held
    from app_private.trash_closure('asset', p_node_id) c
    left join app_public.asset a on a.id = nullif(c.src->>'asset_id', '')::uuid
    -- The trash holds folders and assets that are still soft-deleted.
    where c.src->>'node_type' = 'folder' or a.deleted_at is not null
  ), kept as (
    select c.node_id, c.parent_id from closure c where c.held
    union
    select p.node_id, p.parent_id from closure p join kept k on k.parent_id = p.node_id
  ), purged as materialized (
    select c.* from closure c where c.node_id not in (select k.node_id from kept k)
  ), tombstones as (
    insert into app_private.purged_tree_node (tree, node_id, purged_by)
    select 'asset', p.node_id, v_actor from purged p
  ), logged as (
    insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
    select uuidv7(), 'ASSET_PURGED', 'asset', p.node_id, v_actor from purged p
    returning id, entity_id
  ), detailed as (
    insert into app_public.audit_asset_detail
      (audit_id, slug, slug_path, parent_id, node_type, asset_id, name, order_index)
    select l.id, p.src->>'slug', p.src->>'slug_path', p.parent_id,
           p.src->>'node_type', p.asset_id,
           coalesce(nullif(p.src->>'name', ''), p.original_filename), p.src->>'order_index'
    from logged l
    join purged p on p.node_id = l.entity_id
  )
  select (select count(*) from closure),
         (select count(*) from closure c where c.held),
         (select array_agg(p.asset_id) filter (where p.listed and p.asset_id is not null) from purged p)
  into v_nodes, v_held, v_assets;

  if v_nodes = 0 and p_node_id is not null then
    raise exception 'Node % is not in the trash', p_node_id using errcode = 'no_data_found';
  end if;
  if v_held > 0 and p_node_id is not null then
    raise exception 'An upload for an asset below node % is still running', p_node_id
      using errcode = 'BL028';
  end if;

  return app_private.purge_assets(coalesce(v_assets, '{}'));
end;
$$;

comment on function app_private.purge_asset_trash(uuid) is 'Deletes a trashed asset node with everything trashed below it, or the whole asset trash for a null node: the nodes leave the trash for good and an asset is deleted when the trash lists it under one of them. An asset whose upload or replacement is still running cannot be deleted yet: a single node then fails with `BL028` and nothing is deleted, while emptying the trash keeps that asset and the folders above it. Returns the number of assets deleted.';


create or replace function app_public.purge_deleted_asset_node(p_node_id uuid) returns integer
language sql volatile strict security definer set search_path = pg_catalog, public as $$
  select app_private.purge_asset_trash(p_node_id)
$$;

comment on function app_public.purge_deleted_asset_node(uuid) is 'Deletes a trashed asset or folder permanently, together with everything in the trash below it. `nodeId` is the trash entry''s node id. The files are removed from storage and cannot be restored; content that still references them loses the asset. Fails with `BL028` while the upload of one of these assets, or of a file replacing it, is still running. Returns the number of assets deleted. Requires `asset_write`.';

grant execute on function app_public.purge_deleted_asset_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.empty_asset_trash() returns integer
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.purge_asset_trash(null)
$$;

comment on function app_public.empty_asset_trash() is 'Deletes every asset and folder in the asset trash permanently. The files are removed from storage and cannot be restored; content that still references them loses the asset. An asset whose upload, or the upload of a file replacing it, is still running stays in the trash with the folders above it. Returns the number of assets deleted. Requires `asset_write`.';

grant execute on function app_public.empty_asset_trash() to ":DB_ROLE_USER";


create or replace function app_private.purge_content_nodes(
  p_tree app_public.tree_kind,
  p_node_id uuid default null,
  p_deleted_before timestamptz default null
) returns integer
language plpgsql volatile as $$
declare
  v_actor text := app_private.actor_user_id();
  v_action app_public.audit_action := case p_tree
    when 'document' then 'PAGE_PURGED' when 'symbol' then 'SYMBOL_PURGED' else 'TEMPLATE_PURGED'
  end;
  v_nodes integer;
  v_held integer;
  v_docs uuid[];
begin
  if p_tree = 'asset' then
    raise exception 'The asset trash is purged by purge_asset_trash';
  end if;
  perform pg_advisory_xact_lock(hashtext('app_private.content_purge'));
  -- A submit needs the draft row, so no publish starts between the live check and the delete.
  perform 1 from app_public.publish where status = 'draft' for update;
  perform app_private.lock_tree(format('app_public.%s_tree', p_tree)::regclass);
  perform app_private.lock_tree('app_public.published_tree', p_shared => true);

  with recursive closure as materialized (
    select c.node_id, c.src, c.listed, c.slug_path, d.id as document_id, false as nodeless,
           nullif(c.src->>'parent_id', '')::uuid as parent_id,
           -- A repeated delete keeps the time of its first record; the document knows the last one.
           (coalesce(d.deleted_at, c.deleted_at) >= p_deleted_before) is true
             or app_private.trash_entry_live(p_tree, c.node_id, d.id) as held
    from app_private.trash_closure(p_tree, p_node_id) c
    left join app_public.document d on d.id = nullif(c.src->>'document_id', '')::uuid
    where c.src->>'node_type' = 'folder' or d.deleted_at is not null
    union all
    select d.id, jsonb_build_object('node_type', 'document'), true, null, d.id, true, null,
           (d.deleted_at >= p_deleted_before) is true
             or app_private.trash_entry_live('document', null, d.id)
    from app_private.nodeless_trash_documents() d
    where p_tree = 'document' and p_node_id is null
  ), kept as (
    select c.node_id, c.parent_id from closure c where c.held
    union
    select p.node_id, p.parent_id from closure p join kept k on k.parent_id = p.node_id
  ), purged as materialized (
    select c.* from closure c where c.node_id not in (select k.node_id from kept k)
  ), tombstones as (
    insert into app_private.purged_tree_node (tree, node_id, purged_by)
    select p_tree, p.node_id, v_actor from purged p where not p.nodeless
  ), logged as (
    insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
    select uuidv7(), v_action,
           case when p_tree = 'template' then 'template' else 'content_node' end::app_public.audit_entity_type,
           p.node_id, v_actor
    from purged p
    -- The retention purge is not audited, like those of assets and collection items.
    where p_deleted_before is null
    returning id, entity_id
  ), template_detail as (
    insert into app_public.audit_template_detail
      (audit_id, slug, slug_path, parent_id, node_type, document_id, name, order_index)
    select l.id, p.src->>'slug', p.slug_path, p.parent_id, p.src->>'node_type', p.document_id,
           p.src->>'name', p.src->>'order_index'
    from logged l
    join purged p on p.node_id = l.entity_id
    where p_tree = 'template'
  ), node_detail as (
    insert into app_public.audit_content_node_detail
      (audit_id, slug, slug_path, parent_id, node_type, document_id, name)
    select l.id, p.src->>'slug', p.slug_path, p.parent_id, coalesce(p.src->>'node_type', p_tree::text),
           p.document_id, p.src->>'name'
    from logged l
    join purged p on p.node_id = l.entity_id
    where p_tree <> 'template'
  )
  select (select count(*) from closure),
         (select count(*) from closure c where c.held),
         (select array_agg(p.document_id) filter (where p.listed and p.document_id is not null) from purged p)
  into v_nodes, v_held, v_docs;

  if v_nodes = 0 and p_node_id is not null then
    raise exception 'Node % is not in the trash', p_node_id using errcode = 'no_data_found';
  end if;
  if v_held > 0 and p_node_id is not null then
    raise exception 'Node % or something below it is still live', p_node_id using errcode = 'BL029';
  end if;

  -- Variants first, the order a collaboration store locks them in.
  perform 1 from app_public.document_variant v
  where v.document_id = any (v_docs)
  order by v.id
  for update;

  -- Locking the victims re-checks deleted_at, so a document re-linked by a racing restore is kept.
  select array_agg(victim.id) into v_docs
  from (
    select d.id from app_public.document d
    where d.id = any (v_docs) and d.deleted_at is not null
    order by d.id
    for update
  ) victim;

  update app_public.publish_operation po
  set deleted_subtree_snapshot = (
    select jsonb_agg(
      case when (e.entry #>> '{document,id}')::uuid = any (v_docs)
        then jsonb_set(e.entry, '{document}', 'null')
        else e.entry
      end order by e.n)
    from jsonb_array_elements(po.deleted_subtree_snapshot) with ordinality e(entry, n)
  )
  where po.snapshot_document_ids ?| v_docs::text[];

  delete from app_public.document where id = any (v_docs);
  return coalesce(cardinality(v_docs), 0);
end;
$$;

comment on function app_private.purge_content_nodes(app_public.tree_kind, uuid, timestamptz) is 'Deletes a trashed page, symbol or template node with everything trashed below it, or the whole trash of the tree for a null node: the nodes leave the trash for good and a document is deleted when the trash lists it under one of them, together with its content in delete snapshots. The page trash also loses its documents without a node. A live entry (`trash_entry_live`) and one deleted at or after `p_deleted_before` are held: a single node then fails with `BL029` and nothing is deleted, while the whole trash keeps them and the nodes above them. Returns the number of documents deleted. Checks no permission.';


create or replace function app_private.purge_expired_content_trash(p_retention_days integer) returns integer
language sql volatile as $$
  select coalesce(sum(app_private.purge_content_nodes(
    t.tree, null, now() - make_interval(days => p_retention_days)
  )), 0)::integer
  from unnest(array['document', 'symbol', 'template']::app_public.tree_kind[]) t(tree)
$$;

comment on function app_private.purge_expired_content_trash(integer) is 'Deletes the trashed pages, symbols and templates deleted more than `p_retention_days` ago that are not live, unaudited. A folder stays while something below it stays. Returns the number of documents deleted.';


create or replace function app_private.purge_content_trash(p_tree app_public.tree_kind, p_node_id uuid) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('content_write');
  return app_private.purge_content_nodes(p_tree, p_node_id);
end;
$$;

comment on function app_private.purge_content_trash(app_public.tree_kind, uuid) is 'The permanent delete behind the page, symbol and template purge mutations: `purge_content_nodes` after the `content_write` check, audited as the caller.';


create or replace function app_public.purge_deleted_tree_node(p_node_id uuid) returns integer
language sql volatile strict security definer set search_path = pg_catalog, public as $$
  select app_private.purge_content_trash('document', p_node_id)
$$;

comment on function app_public.purge_deleted_tree_node(uuid) is 'Deletes a trashed page or page folder permanently, together with everything in the trash below it. `nodeId` is the trash entry''s node id. The documents cannot be restored; content that still links to them loses the link. Fails with `BL029` while one of them is still live because its deletion is not published yet. Returns the number of documents deleted. Requires `content_write`.';

grant execute on function app_public.purge_deleted_tree_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.purge_deleted_symbol_node(p_node_id uuid) returns integer
language sql volatile strict security definer set search_path = pg_catalog, public as $$
  select app_private.purge_content_trash('symbol', p_node_id)
$$;

comment on function app_public.purge_deleted_symbol_node(uuid) is 'Deletes a trashed symbol or symbol folder permanently, together with everything in the trash below it. `nodeId` is the trash entry''s node id. The symbols cannot be restored; content that still uses them loses them. Fails with `BL029` while one of them is still live because its deletion is not published yet. Returns the number of documents deleted. Requires `content_write`.';

grant execute on function app_public.purge_deleted_symbol_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.purge_deleted_template_node(p_node_id uuid) returns integer
language sql volatile strict security definer set search_path = pg_catalog, public as $$
  select app_private.purge_content_trash('template', p_node_id)
$$;

comment on function app_public.purge_deleted_template_node(uuid) is 'Deletes a trashed template or template folder permanently, together with everything in the trash below it. `nodeId` is the trash entry''s node id. The templates cannot be restored. Returns the number of documents deleted. Requires `content_write`.';

grant execute on function app_public.purge_deleted_template_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.empty_document_trash() returns integer
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.purge_content_trash('document', null)
$$;

comment on function app_public.empty_document_trash() is 'Deletes every page and page folder in the trash permanently, entries without a node included. The documents cannot be restored; content that still links to them loses the link. A page that is still live because its deletion is not published yet stays in the trash with the nodes above it. Returns the number of documents deleted. Requires `content_write`.';

grant execute on function app_public.empty_document_trash() to ":DB_ROLE_USER";


create or replace function app_public.empty_symbol_trash() returns integer
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.purge_content_trash('symbol', null)
$$;

comment on function app_public.empty_symbol_trash() is 'Deletes every symbol and symbol folder in the trash permanently. The symbols cannot be restored; content that still uses them loses them. A symbol that is still live because its deletion is not published yet stays in the trash with the folders above it. Returns the number of documents deleted. Requires `content_write`.';

grant execute on function app_public.empty_symbol_trash() to ":DB_ROLE_USER";


create or replace function app_public.empty_template_trash() returns integer
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.purge_content_trash('template', null)
$$;

comment on function app_public.empty_template_trash() is 'Deletes every template and template folder in the trash permanently. The templates cannot be restored. Returns the number of documents deleted. Requires `content_write`.';

grant execute on function app_public.empty_template_trash() to ":DB_ROLE_USER";
--! EndIncluded functions/trash-purge.sql

--! split: 20-asset-search.sql
create type app_public.asset_gallery_sort as enum ('natural', 'name', 'size', 'content_type', 'created_at');

comment on type app_public.asset_gallery_sort is 'Sort field for the asset gallery listing. `natural` follows the tree order (sibling order indexes).';

--! Included functions/asset-search.sql
create or replace function app_private.asset_search_text(
  p_asset_id uuid,
  p_filename text,
  p_alt_text text,
  p_tags text[]
) returns tsvector as $$
  select setweight(app_private.search_vector((
           select string_agg(t.name || ' ' || t.slug, ' ')
           from app_public.asset_tree t
           where t.asset_id = p_asset_id)), 'A')
      || setweight(app_private.search_vector(array_to_string(p_tags, ' ')), 'B')
      || setweight(app_private.search_vector(p_filename), 'C')
      || setweight(app_private.search_vector(p_alt_text), 'D')
$$ language sql stable security definer set search_path = pg_catalog, public;

comment on function app_private.asset_search_text(uuid, text, text, text[]) is 'Computes the full-text search document for an asset: referencing tree node names and slugs (weight A), tags (B), original filename (C) and alt text (D), all under the ''simple'' configuration so matching is language-neutral. Each field is indexed both as written and split on its separators, so a filename such as `hero-4-elounda-crete.jpg` is reachable by any of its parts.';


create or replace function app_private.refresh_asset_search_text(p_asset_id uuid) returns void as $$
begin
  -- Locked first, so the update below reads node names committed while it waited.
  perform 1 from app_public.asset where id = p_asset_id for no key update;
  update app_public.asset
  set search_text = app_private.asset_search_text(id, original_filename, alt_text, tags)
  where id = p_asset_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.refresh_asset_search_text(uuid) is 'Recomputes an asset''s search document, e.g. after its tree nodes change. Restricted to the search_text column via the column-listed search trigger, so it cannot recurse.';


create or replace function app_private.tg__asset_search_text() returns trigger as $$
begin
  new.search_text := app_private.asset_search_text(new.id, new.original_filename, new.alt_text, new.tags);
  return new;
end;
$$ language plpgsql security definer set search_path = pg_catalog, public;

comment on function app_private.tg__asset_search_text() is 'Keeps asset.search_text in sync when the searchable asset columns change.';


create or replace function app_private.tg__asset_tree_search_sync() returns trigger as $$
begin
  if tg_op <> 'DELETE' and new.asset_id is not null then
    perform app_private.refresh_asset_search_text(new.asset_id);
  end if;
  if tg_op <> 'INSERT' and old.asset_id is not null
     and (tg_op = 'DELETE' or old.asset_id is distinct from new.asset_id) then
    perform app_private.refresh_asset_search_text(old.asset_id);
  end if;
  return null;
end;
$$ language plpgsql security definer set search_path = pg_catalog, public;

comment on function app_private.tg__asset_tree_search_sync() is 'Propagates tree node changes (create, rename, re-slug, re-link, delete) into the linked asset''s search document.';
--! EndIncluded functions/asset-search.sql
--! Included functions/asset-gallery.sql
-- Owner-owned, so RLS does not apply inside them (see search-query.sql for why the
-- indexes need that), with the same `asset_read` check re-imposed as an ordinary
-- qual. Row-independent, so it compiles to a one-time filter and granting these to
-- the app role exposes nothing: the check gates the scan itself.
create or replace view app_private.readable_asset as
  select a.* from app_public.asset a
  where (select app_private.require_permission('asset_read'));

create or replace view app_private.readable_asset_tree as
  select t.* from app_public.asset_tree t
  where (select app_private.require_permission('asset_read'));

grant select on app_private.readable_asset to ":DB_ROLE_USER";
grant select on app_private.readable_asset_tree to ":DB_ROLE_USER";


-- Plain SQL and free of a SET clause so the planner inlines it: only an inlined
-- body lets the caller's LIMIT reach the sort_path index and stop after one page.
create or replace function app_public.asset_folder_nodes(
  p_parent_id uuid default null,
  p_sort app_public.asset_gallery_sort default 'natural',
  p_desc boolean default false,
  p_category app_public.asset_category[] default null,
  p_mime text[] default null
) returns setof app_public.asset_tree
language sql stable parallel safe rows 100
begin atomic
  select dt.*
  from app_private.readable_asset_tree dt
  join app_private.readable_asset a on a.id = dt.asset_id
  where dt.node_type = 'asset'
    and a.deleted_at is null
    and a.state not in ('pending', 'expired')
    and (p_category is null or a.category = any(p_category))
    and (p_mime is null or a.content_type = any(p_mime))
    -- Spelled out rather than `is not distinct from`: the null-safe operator
    -- is not indexable, so a flat library degrades to a full scan of the tree.
    and ((p_parent_id is null and dt.parent_id is null) or dt.parent_id = p_parent_id)
  order by
    case when p_sort = 'natural' and not p_desc then dt.sort_path end asc,
    case when p_sort = 'natural' and p_desc then dt.sort_path end desc,
    case when p_sort = 'name' and not p_desc then coalesce(nullif(dt.name, ''), dt.slug) end asc,
    case when p_sort = 'name' and p_desc then coalesce(nullif(dt.name, ''), dt.slug) end desc,
    case when p_sort = 'size' and not p_desc then a.size_bytes end asc nulls last,
    case when p_sort = 'size' and p_desc then a.size_bytes end desc nulls last,
    case when p_sort = 'content_type' and not p_desc then a.content_type end asc,
    case when p_sort = 'content_type' and p_desc then a.content_type end desc,
    case when p_sort = 'created_at' and not p_desc then a.created_at end asc,
    case when p_sort = 'created_at' and p_desc then a.created_at end desc,
    dt.id asc;
end;

comment on function app_public.asset_folder_nodes(uuid, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]) is 'Lists the usable asset nodes directly inside a folder; a null `pParentId` means the tree root. `pCategory` (null = all) restricts to the given media categories and `pMime` (null = all) to exact content types. Sorted by tree order (`natural`, the default), display name, file size, content type or upload time. Use `assetSubtreeNodes` to include nested folders, or `assetSearchNodes` to match a term. Requires the `asset_read` permission.';

grant execute on function app_public.asset_folder_nodes(uuid, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]) to ":DB_ROLE_USER";


-- Plain SQL and free of a SET clause for the same reason as asset_folder_nodes:
-- inlined, the caller's LIMIT reaches the sort_path index, which already orders
-- the tree depth-first. Containment narrows that walk but cannot seek into it,
-- so a rooted listing still pays for the rows sorted ahead of the subtree.
create or replace function app_public.asset_subtree_nodes(
  p_root_id uuid default null,
  p_category app_public.asset_category[] default null
) returns setof app_public.asset_tree
language sql stable parallel safe rows 100
begin atomic
  select dt.*
  from app_private.readable_asset_tree dt
  join app_private.readable_asset a on a.id = dt.asset_id
  where dt.node_type = 'asset'
    and a.deleted_at is null
    and a.state not in ('pending', 'expired')
    and (p_category is null or a.category = any(p_category))
    and (p_root_id is null or dt.path <@ (
      select t.path from app_private.readable_asset_tree t where t.id = p_root_id))
  order by dt.sort_path, dt.id;
end;

comment on function app_public.asset_subtree_nodes(uuid, app_public.asset_category[]) is 'Lists the usable asset nodes anywhere beneath a folder; a null `pRootId` means the whole library. `pCategory` (null = all) restricts to the given media categories. Ordered depth-first, so assets arrive grouped under the folder holding them. Use `assetFolderNodes` for one folder level at a time, or `assetSearchNodes` to match a term. Requires the `asset_read` permission.';

grant execute on function app_public.asset_subtree_nodes(uuid, app_public.asset_category[]) to ":DB_ROLE_USER";


-- plpgsql, and so deliberately NOT inlined: with the caller's LIMIT pushed down the
-- planner prefers walking sort_path and filtering, which never exits early for a
-- rare or unmatched term. Kept opaque it always drives from the search_text GIN
-- index, so cost tracks the number of matches, not the size of the library.
create or replace function app_public.asset_search_nodes(
  p_search text default null,
  p_sort app_public.asset_gallery_sort default 'natural',
  p_desc boolean default false,
  p_category app_public.asset_category[] default null,
  p_mime text[] default null
) returns setof app_public.asset_tree
language plpgsql stable parallel safe rows 100 as $$
begin
  perform app_private.assert_permission('asset_read');

  return query
  select dt.*
  from app_private.readable_asset_tree dt
  join app_private.readable_asset a on a.id = dt.asset_id
  where dt.node_type = 'asset'
    and a.deleted_at is null
    and a.state not in ('pending', 'expired')
    and (p_category is null or a.category = any(p_category))
    and (p_mime is null or a.content_type = any(p_mime))
    and a.search_text @@ app_private.prefix_search_query(p_search)
  order by
    case when p_sort = 'natural' and not p_desc then dt.sort_path end asc,
    case when p_sort = 'natural' and p_desc then dt.sort_path end desc,
    case when p_sort = 'name' and not p_desc then coalesce(nullif(dt.name, ''), dt.slug) end asc,
    case when p_sort = 'name' and p_desc then coalesce(nullif(dt.name, ''), dt.slug) end desc,
    case when p_sort = 'size' and not p_desc then a.size_bytes end asc nulls last,
    case when p_sort = 'size' and p_desc then a.size_bytes end desc nulls last,
    case when p_sort = 'content_type' and not p_desc then a.content_type end asc,
    case when p_sort = 'content_type' and p_desc then a.content_type end desc,
    case when p_sort = 'created_at' and not p_desc then a.created_at end asc,
    case when p_sort = 'created_at' and p_desc then a.created_at end desc,
    dt.id asc;
end;
$$;

comment on function app_public.asset_search_nodes(text, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]) is 'Finds usable asset nodes anywhere in the tree whose filename, node name, alt text or tags match `pSearch` (prefix match, all terms required). Returns nothing for a term that normalizes to no searchable text. `pCategory` and `pMime` narrow the result the same way as `assetFolderNodes`, and results follow the same order. Requires the `asset_read` permission.';

grant execute on function app_public.asset_search_nodes(text, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]) to ":DB_ROLE_USER";


create or replace function app_public.asset_folder_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.asset_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.asset_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.asset_tree dt
    where dt.node_type = 'folder'
      and case
        when root_path is null then true
        else dt.path <@ root_path
      end
      and case
        when p_max_depth is null then true
        when root_path is null then nlevel(dt.path) <= p_max_depth
        else nlevel(dt.path) - root_depth <= p_max_depth
      end
    order by dt.sort_path;
end;
$$ language plpgsql stable parallel safe rows 100;

comment on function app_public.asset_folder_subtree(uuid, int) is 'Returns only the folder nodes of an asset subtree as a flat list, ordered for depth-first traversal. A null `pRootId` means the whole library and a null `pMaxDepth` the full depth. Assets are listed separately via `assetFolderNodes`, `assetSubtreeNodes` or `assetSearchNodes`.';

grant execute on function app_public.asset_folder_subtree(uuid, int) to ":DB_ROLE_USER";
--! EndIncluded functions/asset-gallery.sql

create trigger _200_search_text
  before insert or update of original_filename, alt_text, tags on app_public.asset
  for each row execute function app_private.tg__asset_search_text();

create trigger _510_sync_asset_search
  after insert or delete or update of name, slug, asset_id on app_public.asset_tree
  for each row execute function app_private.tg__asset_tree_search_sync();

--! split: 21-asset-delivery.sql
--! Included functions/asset-delivery.sql
create or replace function app_private.asset_delivery(
  p_ids uuid[]
) returns table (
  id uuid,
  category app_public.asset_category,
  state app_public.asset_state,
  content_type text,
  storage_key text,
  etag text,
  width int,
  height int,
  thumbhash text,
  alt_text text,
  caption text,
  watermark boolean,
  watermark_position app_public.asset_anchor,
  custom_metadata jsonb
) as $$
begin
  return query
    select a.id, a.category, a.state, a.content_type, a.storage_key, a.etag,
           a.width, a.height, a.thumbhash, a.alt_text, a.caption,
           a.watermark, a.watermark_position, a.custom_metadata
    from app_public.asset a
    where a.id = any(p_ids)
      and a.deleted_at is null
      and (
        (select app_public.has_permission('asset_read') or app_public.has_permission('content_read'))
        or exists (
          select 1 from app_public.content_ref r
          where r.asset_id = a.id
            and r.in_published
            and (r.source_item_id is null or exists (
              select 1 from app_public.collection_item i
              join app_public.collection c on c.id = i.collection_id
              where i.id = r.source_item_id and c.public_read
            ))
        )
      );
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.asset_delivery(uuid[]) is 'Delivery lookup backing the signed static-render batch query: the storage key and ETag plus layout and mutable-metadata columns for every non-deleted asset among the given ids (unknown/deleted ids are simply absent). The caller builds the imgproxy-signed URLs server-side and gates them on `state = ''ready'' and category = ''image''`. With `asset_read` or `content_read` it finds every asset, otherwise only those that published content places, which leaves out items of collections that are not public. The storage key never leaves the server.';

grant execute on function app_private.asset_delivery(uuid[]) to ":DB_ROLE_USER";


create or replace function app_private.get_asset_render_info(
  p_asset_id uuid
) returns table (
  storage_key text,
  content_type text,
  watermark boolean,
  watermark_position app_public.asset_anchor
) as $$
begin
  perform app_private.assert_permission('asset_read');

  return query
    select a.storage_key, a.content_type, a.watermark, a.watermark_position
    from app_public.asset a
    where a.id = p_asset_id
      and a.deleted_at is null
      and a.state = 'ready'
      and a.category = 'image';
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.get_asset_render_info(uuid) is 'Auth-gated render lookup backing the image proxy endpoint: the storage key, content type and watermark columns of a non-deleted, ready image asset. Requires the `asset_read` permission (raises otherwise). Empty when the asset does not exist, is not ready, or is not an image. The storage key stays server-side; the endpoint streams the imgproxy result back to the client.';

grant execute on function app_private.get_asset_render_info(uuid) to ":DB_ROLE_USER";
--! EndIncluded functions/asset-delivery.sql

--! split: 22-document-search.sql
--! Included functions/document-search.sql
-- Matching is a UNION of two index-driven branches, not `dt.search_text @@ q or
-- dv.search_text @@ q`: an OR spanning two tables can use neither table's GIN index.
-- SECURITY DEFINER for the reason in search-query.sql. The policies this replaces
-- gate on `content_read`, re-asserted below, which drops the incidental reach a
-- `content_read_published` token had into draft content via changed variants.
create or replace function app_public.find_documents(
  p_query text,
  p_type text[] default null,
  p_limit int default 50
) returns setof app_public.document_tree
language plpgsql stable security definer set search_path = pg_catalog, public
parallel safe rows 50 as $$
declare
  -- A local, not a CTE: a plpgsql variable folds into the plan as a constant, so
  -- the planner keeps the tsvector statistics it needs to size the match set.
  v_q tsquery;
begin
  perform app_private.assert_permission('content_read');
  v_q := app_private.prefix_search_query(p_query);

  if nullif(btrim(p_query), '') is null then
    return query
    select dt.* from app_public.document_tree dt
    where dt.node_type = 'document' and (p_type is null or dt.type = any(p_type))
    order by dt.sort_path, dt.id
    limit least(coalesce(p_limit, 50), 200);
    return;
  end if;

  return query
  with matched as (
    select dt.id, true as name_hit, 0::real as content_rank
    from app_public.document_tree dt
    where dt.node_type = 'document'
      and (p_type is null or dt.type = any(p_type))
      and dt.search_text @@ v_q
    union all
    select dt.id, false, ts_rank_cd(dv.search_text, v_q)
    from app_public.document_variant dv
    join app_public.document_tree dt on dt.document_id = dv.document_id
    where dv.search_text @@ v_q
      and dt.node_type = 'document'
      and (p_type is null or dt.type = any(p_type))
  ),
  best as (
    select id, bool_or(name_hit) as name_hit, max(content_rank) as content_rank
    from matched
    group by id
  )
  select dt.*
  from best
  join app_public.document_tree dt on dt.id = best.id
  order by
    best.name_hit desc,
    ts_rank_cd(dt.search_text, v_q) desc,
    best.content_rank desc,
    dt.sort_path
  limit least(coalesce(p_limit, 50), 200);
end;
$$;

comment on function app_public.find_documents(text, text[], int) is 'Searches page nodes by name, slug path, metadata and draft content (prefix match, all terms required); `pType` restricts to given document types (null = all). Draft content is searched across **every** variant, so a page matches on text that exists only in a scheduled variant and is returned once regardless of how many of its variants matched. Published content is not searched. A null or blank `pQuery` lists the pages in tree order instead; any other query with no searchable terms matches nothing. Requires the `content_read` permission (raises otherwise).';

grant execute on function app_public.find_documents(text, text[], int) to ":DB_ROLE_USER";


create or replace function app_public.find_symbols(
  p_query text,
  p_limit int default 50
) returns setof app_public.symbol_tree
language plpgsql stable security definer set search_path = pg_catalog, public
parallel safe rows 50 as $$
declare
  -- A local, not a CTE: a plpgsql variable folds into the plan as a constant, so
  -- the planner keeps the tsvector statistics it needs to size the match set.
  v_q tsquery;
begin
  perform app_private.assert_permission('content_read');
  v_q := app_private.prefix_search_query(p_query);

  if nullif(btrim(p_query), '') is null then
    return query
    select st.* from app_public.symbol_tree st
    where st.node_type = 'symbol'
    order by st.sort_path, st.id
    limit least(coalesce(p_limit, 50), 200);
    return;
  end if;

  return query
  with matched as (
    select st.id, true as name_hit, 0::real as content_rank
    from app_public.symbol_tree st
    where st.node_type = 'symbol'
      and st.search_text @@ v_q
    union all
    select st.id, false, ts_rank_cd(dv.search_text, v_q)
    from app_public.document_variant dv
    join app_public.symbol_tree st on st.document_id = dv.document_id
    where dv.search_text @@ v_q
      and st.node_type = 'symbol'
  ),
  best as (
    select id, bool_or(name_hit) as name_hit, max(content_rank) as content_rank
    from matched
    group by id
  )
  select st.*
  from best
  join app_public.symbol_tree st on st.id = best.id
  order by
    best.name_hit desc,
    ts_rank_cd(st.search_text, v_q) desc,
    best.content_rank desc,
    st.sort_path
  limit least(coalesce(p_limit, 50), 200);
end;
$$;

comment on function app_public.find_symbols(text, int) is 'Searches symbol nodes by name, slug path and draft content across every variant. Matching, ranking, listing without a query and the required `content_read` permission follow `findDocuments`.';

grant execute on function app_public.find_symbols(text, int) to ":DB_ROLE_USER";


create or replace function app_public.find_templates(
  p_query text,
  p_limit int default 50
) returns setof app_public.template_tree
language plpgsql stable security definer set search_path = pg_catalog, public
parallel safe rows 50 as $$
declare
  -- A local, not a CTE: a plpgsql variable folds into the plan as a constant, so
  -- the planner keeps the tsvector statistics it needs to size the match set.
  v_q tsquery;
begin
  perform app_private.assert_permission('content_read');
  v_q := app_private.prefix_search_query(p_query);

  if nullif(btrim(p_query), '') is null then
    return query
    select tt.* from app_public.template_tree tt
    where tt.node_type = 'template'
    order by tt.sort_path, tt.id
    limit least(coalesce(p_limit, 50), 200);
    return;
  end if;

  return query
  with matched as (
    select tt.id, true as name_hit, 0::real as content_rank
    from app_public.template_tree tt
    where tt.node_type = 'template'
      and tt.search_text @@ v_q
    union all
    select tt.id, false, ts_rank_cd(dv.search_text, v_q)
    from app_public.document_variant dv
    join app_public.template_tree tt on tt.document_id = dv.document_id
    where dv.search_text @@ v_q
      and tt.node_type = 'template'
  ),
  best as (
    select id, bool_or(name_hit) as name_hit, max(content_rank) as content_rank
    from matched
    group by id
  )
  select tt.*
  from best
  join app_public.template_tree tt on tt.id = best.id
  order by
    best.name_hit desc,
    ts_rank_cd(tt.search_text, v_q) desc,
    best.content_rank desc,
    tt.sort_path
  limit least(coalesce(p_limit, 50), 200);
end;
$$;

comment on function app_public.find_templates(text, int) is 'Searches template nodes by name, slug path and draft content across every variant. Matching, ranking, listing without a query and the required `content_read` permission follow `findDocuments`.';

grant execute on function app_public.find_templates(text, int) to ":DB_ROLE_USER";
--! EndIncluded functions/document-search.sql

--! split: 23-oauth-client-profile.sql
create table app_private.deleted_oauth_client (
  client_id  text primary key,
  name       text,
  deleted_at timestamptz not null default now()
);

comment on table app_private.deleted_oauth_client is 'The last name of deleted OAuth clients that audit rows still refer to, so the timeline can name them.';

-- Deliberately two columns: `icon`, `uri`, `tos`, `policy` come from the client
-- at open registration, so surfacing them would show unreviewed (and possibly
-- attacker-controlled) content to editors who never consented to that client.
create view app_public.oauth_client_profile as
  select "clientId", name
  from app_auth."oauthClient"
  union all
  select d.client_id, d.name
  from app_private.deleted_oauth_client d
  where not exists (select 1 from app_auth."oauthClient" c where c."clientId" = d.client_id);

comment on view app_public.oauth_client_profile is E'@behavior -query:resource:list -query:resource:connection\nPublic profile of an OAuth client, including deleted clients the audit log still refers to. `name` is chosen by the client at registration and is not verified.';

grant select on app_public.oauth_client_profile to ":DB_ROLE_USER";


--! Included functions/oauth-client-profile.sql
create or replace function app_public.current_client()
returns app_public.oauth_client_profile
stable parallel safe
begin atomic
  select p.*
  from app_public.oauth_client_profile p
  where p."clientId" = app_public.current_client_id();
end;

comment on function app_public.current_client() is 'The OAuth client acting on the user''s behalf: the one a delegated access token was issued to, or the app a session was handed off from. Null for a session someone signed in to directly.';

grant execute on function app_public.current_client() to ":DB_ROLE_USER";

create or replace function app_private.tg__remember_deleted_client() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if exists (select 1 from app_public.audit_log where client_id = old."clientId")
    or exists (select 1 from app_public.publish_operation where created_via = old."clientId")
    or exists (select 1 from app_public.publish_operation where applied_via = old."clientId")
    or exists (select 1 from app_public.publish where submitted_via = old."clientId")
    or exists (select 1 from app_public.asset where created_via = old."clientId")
  then
    insert into app_private.deleted_oauth_client (client_id, name)
    values (old."clientId", old.name)
    on conflict (client_id) do update set name = excluded.name, deleted_at = now();
  end if;
  return old;
end;
$$;

comment on function app_private.tg__remember_deleted_client() is 'Keeps the name of a deleted client that audit rows refer to; unreferenced registrations leave nothing behind.';
--! EndIncluded functions/oauth-client-profile.sql

create trigger _900_remember_deleted_client
  after delete on app_auth."oauthClient"
  for each row execute function app_private.tg__remember_deleted_client();

--! split: 24-auth-sso.sql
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

--! split: 25-audit-admin.sql
create table app_public.audit_admin_detail (
  audit_id           uuid primary key references app_public.audit_log(id) on delete cascade,
  target_user_id     text,
  target_client_id   text,
  target_provider_id text,
  detail             jsonb
);

comment on table app_public.audit_admin_detail is E'@behavior -insert -update -delete\nDetail data for administration audit entries. Targets are plain ids so the row outlives the deleted user, client or provider.';
comment on column app_public.audit_admin_detail.target_user_id is 'The affected user. Null for client, provider and settings actions.';
comment on column app_public.audit_admin_detail.target_client_id is 'The affected OAuth client id. Null unless the action targets a client.';
comment on column app_public.audit_admin_detail.target_provider_id is 'The affected identity provider id. Null unless the action targets a provider.';
comment on column app_public.audit_admin_detail.detail is 'Action-specific summary such as the previous and new role. Null when the action carries no extra data.';

create index audit_admin_detail_target_user_idx on app_public.audit_admin_detail (target_user_id);

alter table app_public.audit_admin_detail enable row level security;

create policy audit_admin_detail_admin_select on app_public.audit_admin_detail
  for select using ((select app_public.has_permission('audit_read')));

grant select on app_public.audit_admin_detail to ":DB_ROLE_USER";


--! Included functions/audit-admin.sql
create or replace function app_private.audit_admin(
  p_action app_public.audit_action,
  p_target_user_id text default null,
  p_target_client_id text default null,
  p_target_provider_id text default null,
  p_detail jsonb default null,
  p_actor_user_id text default null
) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_audit_id uuid := uuidv7();
begin
  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (v_audit_id, p_action, 'admin', v_audit_id, coalesce(p_actor_user_id, app_private.actor_user_id()));

  insert into app_public.audit_admin_detail (audit_id, target_user_id, target_client_id, target_provider_id, detail)
  values (v_audit_id, p_target_user_id, p_target_client_id, p_target_provider_id,
    coalesce(p_detail, '{}'::jsonb) || coalesce((
      select jsonb_strip_nulls(jsonb_build_object('name', u.name, 'email', u.email))
      from app_auth."user" u where u.id = p_target_user_id), '{}'::jsonb));

  return v_audit_id;
end;
$$;

comment on function app_private.audit_admin(app_public.audit_action, text, text, text, jsonb, text) is 'Writes one administration audit row attributed to `p_actor_user_id`, else to the current session, else to no user when the actor is not a user account, as for the ops CLI. The target user''s name and email are kept in the detail, so the row stays readable after the user is gone. Callers gate the action themselves.';

grant execute on function app_private.audit_admin(app_public.audit_action, text, text, text, jsonb, text) to ":DB_ROLE_USER";


create or replace function app_public.audit_admin_detail_user(d app_public.audit_admin_detail)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  join app_public.audit_log al on al.id = d.audit_id
  where up.id = al.user_id;
end;

comment on function app_public.audit_admin_detail_user(app_public.audit_admin_detail) is 'The user who performed this action. Null for the ops CLI.';

grant execute on function app_public.audit_admin_detail_user(app_public.audit_admin_detail) to ":DB_ROLE_USER";


-- Attributed to the consenting user (the auth server has no session);
-- cascaded deletes are covered by USER_DELETED / OAUTH_CLIENT_DELETED.
create or replace function app_private.tg__audit_oauth_consent() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_row record;
begin
  if TG_OP = 'DELETE' then v_row := OLD; else v_row := NEW; end if;

  if v_row."userId" is null then return v_row; end if;

  if TG_OP = 'DELETE' and (
    not exists (select 1 from app_auth."user" u where u.id = OLD."userId")
    or not exists (select 1 from app_auth."oauthClient" c where c."clientId" = OLD."clientId")
  ) then
    return OLD;
  end if;

  if TG_OP = 'UPDATE' and NEW.scopes is not distinct from OLD.scopes then return NEW; end if;

  perform app_private.audit_admin(
    case when TG_OP = 'DELETE' then 'OAUTH_CONSENT_REVOKED' else 'OAUTH_CONSENT_GRANTED' end::app_public.audit_action,
    v_row."userId", v_row."clientId", null::text,
    jsonb_strip_nulls(jsonb_build_object(
      'scopes', v_row.scopes,
      'previousScopes', case when TG_OP = 'UPDATE' then OLD.scopes end
    )),
    v_row."userId"
  );

  return v_row;
end;
$$;

comment on function app_private.tg__audit_oauth_consent() is 'Records a user granting, widening or revoking an application''s access.';
--! EndIncluded functions/audit-admin.sql

--! split: 26-auth-settings.sql
create table app_private.auth_settings (
  id                       boolean primary key default true check (id),
  password_sign_in_enabled boolean not null default true,
  second_factor_required   boolean not null default false,
  passkey_sign_in_enabled  boolean not null default true,
  updated_at               timestamptz not null default now(),
  updated_by               text references app_auth."user"(id) on delete set null
);

insert into app_private.auth_settings default values;

-- better-auth's before-hook and the CLI read and reset this row through the
-- client connection; editors only ever see it through `current_auth_settings`.
grant select, update on app_private.auth_settings to ":DB_ROLE_CLIENT";


create type app_public.password_sign_in_blocker as enum (
  'no_enabled_provider', 'no_admin_with_external_account'
);

comment on type app_public.password_sign_in_blocker is 'Why password sign-in cannot be switched off right now: no identity provider is enabled, or no active admin has an account linked to an enabled provider.';

--! Included functions/auth-settings-guards.sql
create or replace function app_private.user_is_banned(p_banned boolean, p_ban_expires timestamptz) returns boolean
language sql stable as $$
  select coalesce(p_banned, false) and (p_ban_expires is null or p_ban_expires > now());
$$;

comment on function app_private.user_is_banned(boolean, timestamptz) is 'Whether a ban is in force right now: set and either permanent or not yet expired.';

-- Function execute is checked against the caller even inside a view, so
-- `managed_user` needs this granted.
grant execute on function app_private.user_is_banned(boolean, timestamptz) to ":DB_ROLE_USER";

create or replace function app_private.account_signs_in(p_provider_id text, p_email text) returns boolean
language sql stable set search_path = pg_catalog, public as $$
  select case
    when p_provider_id = 'credential' then (select password_sign_in_enabled from app_private.auth_settings)
    else exists (
      select 1 from app_auth."ssoProvider" p
      where p."providerId" = p_provider_id and p.enabled
        -- Sign-in takes the domain after the last '@' and refuses one the provider does not list.
        and (
          jsonb_array_length(p."allowedDomains") = 0
          or exists (
            select 1 from jsonb_array_elements_text(p."allowedDomains") d
            where lower(d) = lower(substring(p_email from '[^@]*$'))
          )
        )
    )
  end;
$$;

comment on function app_private.account_signs_in(text, text) is 'Whether an account of this provider lets a user with this email sign in: a password while password sign-in is on, or an enabled identity provider that allows the email domain.';

create or replace function app_private.password_sign_in_blockers() returns app_public.password_sign_in_blocker[]
language sql stable security definer set search_path = pg_catalog, public as $$
  select array_remove(array[
    case when not exists (select 1 from app_auth."ssoProvider" p where p.enabled)
      then 'no_enabled_provider'::app_public.password_sign_in_blocker end,
    case when not exists (
      select 1
      from app_auth."user" u
      join app_auth."account" a on a."userId" = u.id
      where u.role = 'admin' and not app_private.user_is_banned(u.banned, u."banExpires")
        and a."providerId" <> 'credential' and app_private.account_signs_in(a."providerId", u.email)
    ) then 'no_admin_with_external_account'::app_public.password_sign_in_blocker end
  ], null);
$$;

grant execute on function app_private.password_sign_in_blockers() to ":DB_ROLE_USER";

create or replace function app_private.assert_password_sign_in_safe() returns void
language plpgsql stable security definer set search_path = pg_catalog, public as $$
begin
  if exists (select 1 from app_private.auth_settings s where not s.password_sign_in_enabled)
     and cardinality(app_private.password_sign_in_blockers()) > 0 then
    raise exception 'Password sign-in is disabled and this change would leave no admin able to sign in'
      using errcode = 'BL005';
  end if;
end;
$$;

create or replace function app_private.tg__assert_password_sign_in_safe() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  -- Guarded changes queue on the settings row, so each check sees the changes committed before it.
  perform 1 from app_private.auth_settings for update;
  perform app_private.assert_password_sign_in_safe();
  return null;
end;
$$;

create or replace function app_private.user_has_second_factor(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
    select 1 from app_auth."user" u where u.id = p_user_id and coalesce(u."twoFactorEnabled", false)
  ) or exists (
    select 1
    from app_private.auth_settings s
    join app_auth."passkey" k on k."userId" = p_user_id
    where s.passkey_sign_in_enabled
  );
$$;

comment on function app_private.user_has_second_factor(text) is 'Whether the user has an authenticator app or, while passkey sign-in is on, a passkey.';

grant execute on function app_private.user_has_second_factor(text) to ":DB_ROLE_CLIENT";

create or replace function app_private.second_factor_enforced(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.second_factor_required
     and exists (
       select 1 from app_auth."account" a
       where a."userId" = p_user_id and a."providerId" = 'credential'
     )
  from app_private.auth_settings s;
$$;

comment on function app_private.second_factor_enforced(text) is 'Whether this user has to keep a second factor. Accounts without a password are exempt: their identity provider owns multi-factor authentication.';

grant execute on function app_private.second_factor_enforced(text) to ":DB_ROLE_CLIENT";

create or replace function app_private.second_factor_pending(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select app_private.second_factor_enforced(p_user_id)
     and not app_private.user_has_second_factor(p_user_id);
$$;

comment on function app_private.second_factor_pending(text) is 'Whether enforcement blocks this user until they enrol a second factor.';

grant execute on function app_private.second_factor_pending(text) to ":DB_ROLE_CLIENT";

create or replace function app_private.password_needs_passkey(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select app_private.second_factor_enforced(p_user_id)
     and app_private.user_has_second_factor(p_user_id)
     and not exists (
       select 1 from app_auth."user" u where u.id = p_user_id and coalesce(u."twoFactorEnabled", false)
     );
$$;

comment on function app_private.password_needs_passkey(text) is 'Whether this user''s password alone may not sign them in: a second factor is enforced and a passkey is the only one they have.';

grant execute on function app_private.password_needs_passkey(text) to ":DB_ROLE_CLIENT";
--! EndIncluded functions/auth-settings-guards.sql

create trigger auth_settings_lockout_guard
  after update on app_private.auth_settings
  for each statement execute function app_private.tg__assert_password_sign_in_safe();

create trigger sso_provider_lockout_guard
  after update of "enabled", "allowedDomains" or delete on app_auth."ssoProvider"
  for each statement execute function app_private.tg__assert_password_sign_in_safe();

create trigger account_lockout_guard
  after delete on app_auth."account"
  for each statement execute function app_private.tg__assert_password_sign_in_safe();

create trigger user_lockout_guard
  after update of "role", "banned", "banExpires", "email" or delete on app_auth."user"
  for each statement execute function app_private.tg__assert_password_sign_in_safe();


create type app_public.auth_settings as (
  password_sign_in_enabled   boolean,
  password_sign_in_blockers  app_public.password_sign_in_blocker[],
  second_factor_required     boolean,
  can_require_second_factor  boolean,
  passkey_sign_in_enabled    boolean,
  updated_at                 timestamptz
);

comment on type app_public.auth_settings is 'Site-wide login settings.';
comment on column app_public.auth_settings.password_sign_in_enabled is 'Whether email and password sign-in (and password resets) are accepted. Passkeys and identity providers are unaffected.';
comment on column app_public.auth_settings.password_sign_in_blockers is 'Empty when password sign-in may be switched off; otherwise the reasons it must stay on.';
comment on column app_public.auth_settings.second_factor_required is 'Whether accounts with a password must enrol an authenticator app or passkey before they can use the editor. Accounts that sign in through an identity provider only are exempt.';
comment on column app_public.auth_settings.can_require_second_factor is 'Whether the reader has a second factor themselves, and may therefore switch the requirement on.';
comment on column app_public.auth_settings.passkey_sign_in_enabled is 'Whether passkeys can be registered and used to sign in.';

create type app_public.login_options as (
  password_sign_in_enabled boolean,
  passkey_sign_in_enabled  boolean
);

comment on type app_public.login_options is 'What the sign-in screen may offer.';


--! Included functions/auth-settings.sql
create or replace function app_public.current_auth_settings() returns app_public.auth_settings
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.password_sign_in_enabled, app_private.password_sign_in_blockers(),
         s.second_factor_required,
         app_private.user_has_second_factor(app_public.current_user_id()),
         s.passkey_sign_in_enabled, s.updated_at
  from app_private.auth_settings s
  where app_private.require_permission('user_manage');
$$;

comment on function app_public.current_auth_settings() is 'The site login settings. Requires the `user_manage` permission (raises otherwise).';

grant execute on function app_public.current_auth_settings() to ":DB_ROLE_USER";

create or replace function app_public.update_auth_settings(
  p_password_sign_in_enabled boolean default null,
  p_second_factor_required boolean default null,
  p_passkey_sign_in_enabled boolean default null
) returns app_public.auth_settings
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');

  update app_private.auth_settings
  set password_sign_in_enabled = coalesce(p_password_sign_in_enabled, password_sign_in_enabled),
      second_factor_required = coalesce(p_second_factor_required, second_factor_required),
      passkey_sign_in_enabled = coalesce(p_passkey_sign_in_enabled, passkey_sign_in_enabled),
      updated_at = now(),
      updated_by = app_private.actor_user_id();

  -- Enrol first, then enforce: otherwise the admin locks themselves out with the save.
  if (select second_factor_required from app_private.auth_settings)
     and not app_private.user_has_second_factor(app_public.current_user_id()) then
    raise exception 'Set up a second factor for your own account before requiring one'
      using errcode = 'BL006';
  end if;

  return app_public.current_auth_settings();
end;
$$;

comment on function app_public.update_auth_settings(boolean, boolean, boolean) is 'Saves the login settings; null leaves a setting unchanged. Switching password sign-in off is refused while `passwordSignInBlockers` is not empty; requiring a second factor is refused until the acting admin has one. Requires the `user_manage` permission.';

grant execute on function app_public.update_auth_settings(boolean, boolean, boolean) to ":DB_ROLE_USER";

create or replace function app_public.login_options() returns app_public.login_options
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.password_sign_in_enabled, s.passkey_sign_in_enabled from app_private.auth_settings s;
$$;

comment on function app_public.login_options() is 'Sign-in options for the login screen. Readable without a session.';

grant execute on function app_public.login_options() to ":DB_ROLE_ANON";
grant execute on function app_public.login_options() to ":DB_ROLE_USER";

create or replace function app_private.tg__audit_auth_settings() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.audit_admin('AUTH_SETTINGS_UPDATED', null, null, null,
    jsonb_build_object(
      'passwordSignInEnabled', new.password_sign_in_enabled,
      'secondFactorRequired', new.second_factor_required,
      'passkeySignInEnabled', new.passkey_sign_in_enabled));
  return new;
end;
$$;

comment on function app_private.tg__audit_auth_settings() is 'Records a settings change whoever made it, including the ops CLI, which skips the editor''s checks.';
--! EndIncluded functions/auth-settings.sql


create trigger _900_audit
  after update on app_private.auth_settings
  for each row when (
    old.password_sign_in_enabled is distinct from new.password_sign_in_enabled
    or old.second_factor_required is distinct from new.second_factor_required
    or old.passkey_sign_in_enabled is distinct from new.passkey_sign_in_enabled
  )
  execute function app_private.tg__audit_auth_settings();

--! split: 27-managed-users.sql
create type app_public.user_role as enum ('user', 'publisher', 'admin');

comment on type app_public.user_role is 'Application role of a user. Mirrors the roles in `src/lib/permissions.ts`.';

create type app_public.managed_user_status as enum (
  'active', 'invited', 'invite_expired', 'banned'
);

comment on type app_public.managed_user_status is 'Lifecycle of a managed user: `invited` while the invitation link is valid, `invite_expired` once it lapsed before a password, provider or passkey was set up, `banned` while a ban is in force, otherwise `active`.';

--! Included functions/sign-in-methods.sql
create or replace function app_private.user_has_sign_in_method(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (select 1 from app_auth."account" a where a."userId" = p_user_id)
      or exists (select 1 from app_auth."passkey" p where p."userId" = p_user_id);
$$;

comment on function app_private.user_has_sign_in_method(text) is 'Whether the user can sign in: a password, a linked identity provider or a passkey. Until then an invitation is pending.';

grant execute on function app_private.user_has_sign_in_method(text) to ":DB_ROLE_USER";

create or replace function app_private.keeps_sign_in_method(
  p_user_id text,
  p_removed_account_id text default null,
  p_removed_passkey_id text default null
) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
      select 1
      from app_auth."account" a
      join app_auth."user" u on u.id = a."userId"
      where a."userId" = p_user_id and a."id" is distinct from p_removed_account_id
        and app_private.account_signs_in(a."providerId", u.email)
    )
    or (
      (select passkey_sign_in_enabled from app_private.auth_settings)
      and exists (
        select 1 from app_auth."passkey" k
         where k."userId" = p_user_id and k.id is distinct from p_removed_passkey_id
      )
    );
$$;

comment on function app_private.keeps_sign_in_method(text, text, text) is 'Whether the user can still sign in without the given account or passkey: through an enabled identity provider that allows their email domain, a password while password sign-in is on, or a passkey while passkey sign-in is on.';

grant execute on function app_private.keeps_sign_in_method(text, text, text) to ":DB_ROLE_USER";

create or replace function app_private.tg__consume_invite_tokens() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.consume_invite_tokens(new."userId");
  return new;
end;
$$;

comment on function app_private.tg__consume_invite_tokens() is 'Spends pending invitation links once the user gains a way to sign in, however it was added.';
--! EndIncluded functions/sign-in-methods.sql

create view app_public.managed_user as
  select
    u.id,
    u.name,
    u.email::text as email,
    u.image,
    case when u.role in ('user', 'publisher', 'admin') then u.role::app_public.user_role end as role,
    app_private.user_is_banned(u.banned, u."banExpires") as banned,
    case
      when app_private.user_is_banned(u.banned, u."banExpires") then u."banReason"
    end as ban_reason,
    u."banExpires" as ban_expires,
    u."emailVerified" as email_verified,
    u."createdAt" as created_at,
    case
      when app_private.user_is_banned(u.banned, u."banExpires") then 'banned'
      when not app_private.user_has_sign_in_method(u.id) then
        -- An invitation without a link (password sign-in off) never expires on its own.
        case when inv.expires_at is null or inv.expires_at > now() then 'invited' else 'invite_expired' end
      else 'active'
    end::app_public.managed_user_status as status,
    inv.expires_at as invite_expires_at,
    (select max(s."updatedAt") from app_auth."session" s where s."userId" = u.id) as last_seen_at,
    exists (select 1 from app_auth."account" a where a."userId" = u.id and a."providerId" = 'credential') as has_password,
    coalesce((
      select array_agg(a."providerId" order by a."providerId")
      from app_auth."account" a
      where a."userId" = u.id and a."providerId" <> 'credential'
    ), '{}'::text[]) as linked_provider_ids
  from app_auth."user" u
  left join lateral (
    select max(v."expiresAt") as expires_at
    from app_auth."verification" v
    where v.value = u.id and v.identifier like 'reset-password:%'
  ) inv on true
  where u.role is distinct from 'service' and app_private.require_permission('user_manage');

comment on view app_public.managed_user is E'@primaryKey id\n@behavior -insert -update -delete\nA user as seen by an administrator, excluding machine clients. Requires the `user_manage` permission (raises otherwise).';
comment on column app_public.managed_user.email is E'@behavior +attribute:filterBy +attribute:orderBy\nSign-in email address.';
comment on column app_public.managed_user.name is E'@behavior +attribute:orderBy\nDisplay name.';
comment on column app_public.managed_user.image is E'@behavior -attribute:filterBy -attribute:orderBy\nProfile picture URL. Null without one.';
comment on column app_public.managed_user.role is E'@behavior +attribute:filterBy +attribute:orderBy\nApplication role. Null when the stored role is not one of the known roles.';
comment on column app_public.managed_user.banned is 'True while a ban is in force.';
comment on column app_public.managed_user.ban_reason is 'Reason recorded with the ban. Null when not banned or none was given.';
comment on column app_public.managed_user.ban_expires is 'When a temporary ban ends. Null for permanent bans and unbanned users.';
comment on column app_public.managed_user.status is E'@behavior +attribute:filterBy +attribute:orderBy\nLifecycle status derived from bans, linked accounts, passkeys and open invitation links.';
comment on column app_public.managed_user.invite_expires_at is 'When the newest invitation link stops working. Null once the user has signed in or was never invited by link.';
comment on column app_public.managed_user.last_seen_at is E'@behavior +attribute:orderBy\nLast session activity. Null when the user never signed in or every session has been purged.';
comment on column app_public.managed_user.has_password is 'Whether the user can sign in with a password.';
comment on column app_public.managed_user.linked_provider_ids is 'Identity providers with an account linked to this user.';
comment on column app_public.managed_user.created_at is E'@behavior +attribute:orderBy\nWhen the user was created or invited.';

grant select on app_public.managed_user to ":DB_ROLE_USER";


create index user_search_idx on app_auth."user"
  using gin ((app_private.search_vector(name) || app_private.search_vector(email::text)));

create index verification_invite_idx on app_auth."verification" (value)
  where identifier like 'reset-password:%';

create type app_public.managed_user_sort as enum ('name', 'email', 'role', 'status', 'created_at', 'last_seen_at');

comment on type app_public.managed_user_sort is 'Sort field for the user administration listing.';

create table app_private.user_access_revocation (
  user_id    text primary key references app_auth."user" ("id") on delete cascade,
  revoked_at timestamptz not null
);

comment on table app_private.user_access_revocation is 'When an admin last ended every session of a user; OAuth refresh tokens from an earlier sign-in and access tokens issued before it are refused.';

grant select on app_private.user_access_revocation to ":DB_ROLE_CLIENT";

--! Included functions/managed-users.sql
create or replace function app_public.search_managed_users(
  p_query text default null,
  p_role app_public.user_role default null,
  p_status app_public.managed_user_status default null,
  p_sort app_public.managed_user_sort default 'created_at',
  p_desc boolean default true
) returns setof app_public.managed_user
language sql stable as $$
  select m.*
  from app_public.managed_user m
  where (p_query is null or p_query = ''
    or (app_private.search_vector(m.name) || app_private.search_vector(m.email)) @@ app_private.prefix_search_query(p_query))
    and (p_role is null or m.role = p_role)
    and (p_status is null or m.status = p_status)
  order by
    case when p_sort = 'name' and not p_desc then m.name end asc,
    case when p_sort = 'name' and p_desc then m.name end desc,
    case when p_sort = 'email' and not p_desc then m.email end asc,
    case when p_sort = 'email' and p_desc then m.email end desc,
    case when p_sort = 'role' and not p_desc then m.role end asc,
    case when p_sort = 'role' and p_desc then m.role end desc,
    case when p_sort = 'status' and not p_desc then m.status end asc,
    case when p_sort = 'status' and p_desc then m.status end desc,
    case when p_sort = 'created_at' and not p_desc then m.created_at end asc,
    case when p_sort = 'created_at' and p_desc then m.created_at end desc,
    case when p_sort = 'last_seen_at' and not p_desc then m.last_seen_at end asc nulls last,
    case when p_sort = 'last_seen_at' and p_desc then m.last_seen_at end desc nulls last,
    m.id asc;
$$;

comment on function app_public.search_managed_users(text, app_public.user_role, app_public.managed_user_status, app_public.managed_user_sort, boolean) is 'Users whose name or email starts with the given words (every word must match), optionally narrowed by role and status. Requires the `user_manage` permission (raises otherwise).';

grant execute on function app_public.search_managed_users(text, app_public.user_role, app_public.managed_user_status, app_public.managed_user_sort, boolean) to ":DB_ROLE_USER";

create or replace function app_private.assert_admin_stays(p_user_id text) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  -- Serialises concurrent demotions so two of them cannot both see "another admin remains".
  perform 1 from app_auth."user" where role = 'admin' for no key update;
  if (select role from app_auth."user" where id = p_user_id) = 'admin' and not exists (
    select 1 from app_auth."user" u
    where u.role = 'admin' and u.id <> p_user_id
      and not app_private.user_is_banned(u.banned, u."banExpires")
  ) then
    raise exception 'At least one active admin must remain' using errcode = 'BL008';
  end if;
end;
$$;

comment on function app_private.assert_admin_stays(text) is 'Raises BL008 when the user is an active admin and no other active admin would remain.';

create or replace function app_private.assert_not_self(p_user_id text) returns void
language plpgsql stable set search_path = pg_catalog, public as $$
begin
  if p_user_id = app_public.current_user_id() then
    raise exception 'This action cannot target your own account' using errcode = 'BL007';
  end if;
end;
$$;

comment on function app_private.assert_not_self(text) is 'Raises BL007 when the action targets the acting user. Never matches for the ops CLI, whose actor is not a user account.';

create or replace function app_private.notify_credential_revoked(p_user_id text, p_client_id text) returns void
language sql volatile set search_path = pg_catalog, public as $$
  select pg_notify('credential_revoked', json_strip_nulls(json_build_object('userId', p_user_id, 'clientId', p_client_id))::text);
$$;

comment on function app_private.notify_credential_revoked(text, text) is 'Tells listeners to re-check the open sockets of a user, an application, or one user''s grant to it.';

create or replace function app_private.tg__notify_sessions_ended() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.notify_credential_revoked("userId", null)
     from ended where "expiresAt" > now();
  return null;
end;
$$;

comment on function app_private.tg__notify_sessions_ended() is 'Tells listeners which users lost a session, so sockets opened with it close at once.';

create or replace function app_private.revoke_user_access(p_user_id text) returns int
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_count int;
begin
  perform 1 from app_auth."user" where id = p_user_id for update;
  insert into app_private.user_access_revocation (user_id, revoked_at) values (p_user_id, now())
  on conflict (user_id) do update set revoked_at = excluded.revoked_at;
  delete from app_auth."session" where "userId" = p_user_id;
  get diagnostics v_count = row_count;
  update app_auth."oauthRefreshToken" set revoked = now() where "userId" = p_user_id and revoked is null;
  update app_auth."oauthAccessToken" set revoked = now() where "userId" = p_user_id and revoked is null;
  perform app_private.notify_credential_revoked(p_user_id, null);
  return v_count;
end;
$$;

comment on function app_private.revoke_user_access(text) is 'Ends every session, token and OAuth grant of a user, refusing tokens issued until now. Returns the number of sessions ended.';

grant execute on function app_private.revoke_user_access(text) to ":DB_ROLE_CLIENT";

create or replace function app_private.consume_invite_tokens(p_user_id text) returns void
language sql volatile security definer set search_path = pg_catalog, public as $$
  delete from app_auth."verification" where value = p_user_id and identifier like 'reset-password:%';
$$;

grant execute on function app_private.consume_invite_tokens(text) to ":DB_ROLE_USER";

create or replace function app_private.assert_managed_user(p_user_id text) returns void
language plpgsql stable set search_path = pg_catalog, public as $$
begin
  perform 1 from app_auth."user" where id = p_user_id and role is distinct from 'service';
  if not found then
    raise exception 'User not found' using errcode = 'no_data_found';
  end if;
end;
$$;

comment on function app_private.assert_managed_user(text) is 'Raises unless the id is a user account; machine client identities are managed through their OAuth client.';

grant execute on function app_private.assert_managed_user(text) to ":DB_ROLE_CLIENT";

create or replace function app_private.set_user_role(p_user_id text, p_role app_public.user_role) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_managed_user(p_user_id);
  if p_role <> 'admin' then
    perform app_private.assert_admin_stays(p_user_id);
  end if;

  update app_auth."user" set role = p_role::text, "updatedAt" = now() where id = p_user_id;
end;
$$;

comment on function app_private.set_user_role(text, app_public.user_role) is 'Writes a role in the same transaction that checks an active admin remains. Callers own the permission check.';

grant execute on function app_private.set_user_role(text, app_public.user_role) to ":DB_ROLE_CLIENT";

create or replace function app_public.set_user_role(p_user_id text, p_role app_public.user_role) returns app_public.managed_user
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');
  perform app_private.assert_not_self(p_user_id);
  perform app_private.set_user_role(p_user_id, p_role);

  return m from app_public.managed_user m where m.id = p_user_id;
end;
$$;

comment on function app_public.set_user_role(text, app_public.user_role) is 'Changes a user''s role. Refused for your own account and when it would demote the last active admin. Requires the `user_manage` permission.';

grant execute on function app_public.set_user_role(text, app_public.user_role) to ":DB_ROLE_USER";

create or replace function app_public.ban_user(
  p_user_id text,
  p_reason text default null,
  p_expires_at timestamptz default null
) returns app_public.managed_user
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');
  perform app_private.assert_managed_user(p_user_id);
  perform app_private.assert_not_self(p_user_id);
  perform app_private.assert_admin_stays(p_user_id);
  if p_expires_at is not null and p_expires_at <= now() then
    raise exception 'A temporary ban has to end in the future' using errcode = 'check_violation';
  end if;

  update app_auth."user"
  set banned = true, "banReason" = p_reason, "banExpires" = p_expires_at, "updatedAt" = now()
  where id = p_user_id;
  if not found then
    raise exception 'User not found' using errcode = 'no_data_found';
  end if;

  perform app_private.revoke_user_access(p_user_id);
  perform app_private.audit_admin('USER_BANNED', p_user_id, null, null,
    jsonb_strip_nulls(jsonb_build_object('reason', p_reason, 'expiresAt', p_expires_at)));

  return m from app_public.managed_user m where m.id = p_user_id;
end;
$$;

comment on function app_public.ban_user(text, text, timestamptz) is 'Bans a user, ends their sessions and revokes their delegated tokens. `pExpiresAt` null means until unbanned. Refused for your own account and for the last active admin. Requires the `user_manage` permission.';

grant execute on function app_public.ban_user(text, text, timestamptz) to ":DB_ROLE_USER";

create or replace function app_public.unban_user(p_user_id text) returns app_public.managed_user
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');
  perform app_private.assert_managed_user(p_user_id);

  update app_auth."user"
  set banned = false, "banReason" = null, "banExpires" = null, "updatedAt" = now()
  where id = p_user_id;
  if not found then
    raise exception 'User not found' using errcode = 'no_data_found';
  end if;

  perform app_private.audit_admin('USER_UNBANNED', p_user_id);

  return m from app_public.managed_user m where m.id = p_user_id;
end;
$$;

comment on function app_public.unban_user(text) is 'Lifts a ban. Requires the `user_manage` permission.';

grant execute on function app_public.unban_user(text) to ":DB_ROLE_USER";

create or replace function app_public.revoke_user_sessions(p_user_id text) returns int
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_count int;
begin
  perform app_private.assert_permission('user_manage');
  perform app_private.assert_managed_user(p_user_id);
  v_count := app_private.revoke_user_access(p_user_id);
  perform app_private.audit_admin('USER_SESSIONS_REVOKED', p_user_id, null, null,
    jsonb_build_object('sessions', v_count));
  return v_count;
end;
$$;

comment on function app_public.revoke_user_sessions(text) is 'Ends every session of a user and revokes their delegated tokens; returns the number of sessions ended. Requires the `user_manage` permission.';

grant execute on function app_public.revoke_user_sessions(text) to ":DB_ROLE_USER";

create or replace function app_private.delete_user_row(p_user_id text, p_action app_public.audit_action) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_email text;
  v_name text;
begin
  perform app_private.assert_not_self(p_user_id);
  perform app_private.assert_admin_stays(p_user_id);

  perform app_private.consume_invite_tokens(p_user_id);
  delete from app_auth."user" where id = p_user_id and role is distinct from 'service'
  returning email, name into v_email, v_name;
  if not found then
    return false;
  end if;

  perform app_private.audit_admin(p_action, p_user_id, null, null,
    jsonb_strip_nulls(jsonb_build_object('email', v_email, 'name', v_name)));
  return true;
end;
$$;

create or replace function app_public.delete_user(p_user_id text) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');
  return app_private.delete_user_row(p_user_id, 'USER_DELETED');
end;
$$;

comment on function app_public.delete_user(text) is 'Permanently deletes a user together with their sessions, linked accounts and passkeys; content they created keeps its data but loses the attribution. Refused for your own account and for the last active admin. Requires the `user_manage` permission.';

grant execute on function app_public.delete_user(text) to ":DB_ROLE_USER";

create or replace function app_public.revoke_invite(p_user_id text) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');
  -- Conflicts with the key share lock of an account or passkey the invitee is adding meanwhile.
  perform 1 from app_auth."user" where id = p_user_id for update;
  if (select status from app_public.managed_user where id = p_user_id) not in ('invited', 'invite_expired') then
    raise exception 'Only pending invitations can be revoked' using errcode = 'BL009';
  end if;
  return app_private.delete_user_row(p_user_id, 'INVITE_REVOKED');
end;
$$;

comment on function app_public.revoke_invite(text) is 'Withdraws a pending invitation by deleting the invited user. Refused once the user has signed in. Requires the `user_manage` permission.';

grant execute on function app_public.revoke_invite(text) to ":DB_ROLE_USER";

create or replace function app_private.tg__audit_user_role() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.audit_admin('USER_ROLE_CHANGED', new.id, null, null,
    jsonb_build_object('previousRole', old.role, 'role', new.role));
  return new;
end;
$$;

comment on function app_private.tg__audit_user_role() is 'Records a role change whoever made it, including the ops CLI, which skips the editor''s guards.';
--! EndIncluded functions/managed-users.sql

create trigger _900_notify_sessions_ended
  after delete on app_auth."session"
  referencing old table as ended
  for each statement execute function app_private.tg__notify_sessions_ended();

create view app_public.managed_session as
  select
    s.id,
    s."userId" as user_id,
    s."createdAt" as created_at,
    s."updatedAt" as updated_at,
    s."expiresAt" as expires_at,
    s."ipAddress" as ip_address,
    s."userAgent" as user_agent,
    s."impersonatedBy" as impersonated_by
  from app_auth."session" s
  where app_private.require_permission('user_manage');

comment on view app_public.managed_session is E'@primaryKey id\n@foreignKey (user_id) references app_public.managed_user (id)\n@behavior -insert -update -delete\nA sign-in session of a managed user. Requires the `user_manage` permission (raises otherwise).';
comment on column app_public.managed_session.ip_address is 'Client address recorded at sign-in. Null when unknown.';
comment on column app_public.managed_session.user_agent is 'Browser user agent recorded at sign-in. Null when unknown.';
comment on column app_public.managed_session.impersonated_by is 'Admin who opened this session on the user''s behalf. Null for the user''s own sessions.';

grant select on app_public.managed_session to ":DB_ROLE_USER";


create trigger _900_audit_role
  after update of role on app_auth."user"
  for each row when (old.role is distinct from new.role)
  execute function app_private.tg__audit_user_role();

create trigger _200_consume_invite_tokens
  after insert on app_auth."account"
  for each row execute function app_private.tg__consume_invite_tokens();

create trigger _200_consume_invite_tokens
  after insert on app_auth."passkey"
  for each row execute function app_private.tg__consume_invite_tokens();

--! split: 28-identity-providers.sql
create view app_public.identity_provider as
  select
    p.id,
    p."providerId" as provider_id,
    p."displayName" as display_name,
    p.issuer,
    p.enabled,
    coalesce(array(select jsonb_array_elements_text(p."allowedDomains")), '{}'::text[]) as allowed_domains,
    p."roleMapping" as role_mapping,
    o.cfg->>'clientId' as client_id,
    (o.cfg->>'clientSecret') is not null as has_client_secret,
    coalesce(array(select jsonb_array_elements_text(o.cfg->'scopes')), '{}'::text[]) as scopes,
    coalesce((o.cfg->>'pkce')::boolean, true) as pkce,
    o.cfg->>'discoveryEndpoint' as discovery_endpoint,
    p."createdBy" as created_by,
    p."createdAt" as created_at,
    p."updatedAt" as updated_at
  from app_auth."ssoProvider" p
  cross join lateral (select p."oidcConfig"::jsonb as cfg) o
  where app_private.require_permission('user_manage');

comment on view app_public.identity_provider is E'@primaryKey id\n@behavior -insert -update -delete\nAn external OpenID Connect identity provider used for sign-in. The client secret is never readable; `hasClientSecret` tells whether one is stored. Requires the `user_manage` permission (raises otherwise).';
comment on column app_public.identity_provider.provider_id is E'@behavior +attribute:filterBy +attribute:orderBy\nStable slug that is part of the callback URL registered at the provider.';
comment on column app_public.identity_provider.display_name is E'@behavior +attribute:orderBy\nLabel shown on the sign-in button.';
comment on column app_public.identity_provider.issuer is 'OpenID issuer URL.';
comment on column app_public.identity_provider.enabled is E'@behavior +attribute:filterBy\nDisabled providers are hidden from the sign-in screen and reject sign-in attempts.';
comment on column app_public.identity_provider.allowed_domains is 'Email domains accepted from this provider. Empty means any domain.';
comment on column app_public.identity_provider.role_mapping is 'Claim-to-role mapping applied on every sign-in, as `{"claim": "groups", "map": {"cms-admins": "admin"}, "default": "user"}`. Null when roles are managed manually.';
comment on column app_public.identity_provider.client_id is 'OAuth client id registered at the provider.';
comment on column app_public.identity_provider.has_client_secret is 'Whether a client secret is stored.';
comment on column app_public.identity_provider.scopes is 'Scopes requested from the provider.';
comment on column app_public.identity_provider.pkce is 'Whether PKCE is used for the authorization code flow.';
comment on column app_public.identity_provider.discovery_endpoint is 'OpenID discovery document URL. Null when endpoints were configured by hand.';
comment on column app_public.identity_provider.created_by is 'Admin who created the provider. Null when the ops CLI created it or when that user was deleted.';

grant select on app_public.identity_provider to ":DB_ROLE_USER";


create type app_public.public_identity_provider as (
  provider_id  text,
  display_name text
);

comment on type app_public.public_identity_provider is 'An enabled identity provider as offered on the sign-in screen.';


--! Included functions/identity-providers.sql
create or replace function app_public.set_identity_provider_enabled(p_id text, p_enabled boolean) returns app_public.identity_provider
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_provider_id text;
begin
  perform app_private.assert_permission('user_manage');

  update app_auth."ssoProvider" set enabled = p_enabled, "updatedAt" = now()
  where id = p_id returning "providerId" into v_provider_id;
  if not found then
    raise exception 'Identity provider not found' using errcode = 'no_data_found';
  end if;

  return ip from app_public.identity_provider ip where ip.id = p_id;
end;
$$;

comment on function app_public.set_identity_provider_enabled(text, boolean) is 'Enables or disables sign-in through a provider. Disabling is refused when password sign-in is off and this was the last provider an admin can use. Requires the `user_manage` permission.';

grant execute on function app_public.set_identity_provider_enabled(text, boolean) to ":DB_ROLE_USER";

create or replace function app_public.delete_identity_provider(p_id text) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');

  delete from app_auth."ssoProvider" where id = p_id;
  return found;
end;
$$;

comment on function app_public.delete_identity_provider(text) is 'Removes a provider and unlinks every account that used it. Refused when password sign-in is off and this was the last provider an admin can use. Requires the `user_manage` permission.';

grant execute on function app_public.delete_identity_provider(text) to ":DB_ROLE_USER";

create or replace function app_private.tg__audit_identity_provider() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if tg_op = 'DELETE' then
    perform app_private.audit_admin('IDENTITY_PROVIDER_DELETED', null, null, old."providerId");
    return old;
  end if;
  if tg_op = 'INSERT' then
    perform app_private.audit_admin('IDENTITY_PROVIDER_CREATED', null, null, new."providerId");
    return new;
  end if;
  perform app_private.audit_admin('IDENTITY_PROVIDER_UPDATED', null, null, new."providerId",
    case when new.enabled is distinct from old.enabled
      then jsonb_build_object('enabled', new.enabled) end);
  return new;
end;
$$;

comment on function app_private.tg__audit_identity_provider() is 'Records every provider change, whoever made it: an administrator in the editor or the ops CLI.';

create or replace function app_public.public_identity_providers() returns setof app_public.public_identity_provider
language sql stable security definer set search_path = pg_catalog, public as $$
  select p."providerId", p."displayName"
  from app_auth."ssoProvider" p
  where p.enabled
  order by p."displayName", p."providerId";
$$;

comment on function app_public.public_identity_providers() is 'Enabled identity providers for the sign-in screen. Readable without a session.';

grant execute on function app_public.public_identity_providers() to ":DB_ROLE_ANON";
grant execute on function app_public.public_identity_providers() to ":DB_ROLE_USER";
--! EndIncluded functions/identity-providers.sql

create trigger _900_audit
  after insert or update or delete on app_auth."ssoProvider"
  for each row execute function app_private.tg__audit_identity_provider();

-- A foreign key through a generated column, since password accounts have no provider row.
alter table app_auth."account"
  add column "ssoProviderId" text
    generated always as (nullif("providerId", 'credential')) stored
    references app_auth."ssoProvider" ("providerId") on delete cascade;

create index "account_ssoProviderId_idx" on app_auth."account" ("ssoProviderId");

--! split: 29-managed-oauth-clients.sql
create type app_public.oauth_client_kind as enum ('machine', 'app', 'self_registered', 'resource_server');

comment on type app_public.oauth_client_kind is '`machine` clients authenticate with their own credentials (client_credentials), `app` clients act on behalf of a consenting user, `self_registered` clients registered themselves dynamically (for example MCP connectors), `resource_server` clients exchange tokens issued for them for backend tokens (RFC 8693), as a separately hosted MCP endpoint does.';


--! Included functions/oauth-client-kind.sql
create or replace function app_private.oauth_client_kind(
  p_metadata jsonb,
  p_grant_types jsonb
) returns app_public.oauth_client_kind
language sql immutable as $$
  select case
    when not coalesce(p_metadata @> '{"provisioned": true}', false) then 'self_registered'
    when coalesce(p_grant_types @> '["urn:ietf:params:oauth:grant-type:token-exchange"]', false) then 'resource_server'
    when coalesce(p_grant_types @> '["client_credentials"]', false) then 'machine'
    else 'app'
  end::app_public.oauth_client_kind;
$$;

grant execute on function app_private.oauth_client_kind(jsonb, jsonb) to ":DB_ROLE_USER";

create or replace function app_private.oauth_client_session_handoff(
  p_metadata jsonb,
  p_grant_types jsonb,
  p_application_type text
) returns boolean
language sql immutable as $$
  select case
    when app_private.oauth_client_kind(p_metadata, p_grant_types) = 'app' and p_application_type = 'native'
      then coalesce(p_metadata @> '{"sessionHandoff": true}', false)
  end;
$$;

comment on function app_private.oauth_client_session_handoff(jsonb, jsonb, text) is 'Whether a client may trade its access token for a session in its web views. Null for clients that cannot: everything but provisioned native app clients.';

grant execute on function app_private.oauth_client_session_handoff(jsonb, jsonb, text) to ":DB_ROLE_USER";
--! EndIncluded functions/oauth-client-kind.sql

create view app_public.managed_oauth_client as
  select
    c."clientId" as client_id,
    c.name,
    app_private.oauth_client_kind(c.metadata, c."grantTypes") as kind,
    coalesce(c.disabled, false) as disabled,
    coalesce(array(select jsonb_array_elements_text(c.scopes)), '{}'::text[]) as scopes,
    coalesce(array(select jsonb_array_elements_text(c."grantTypes")), '{}'::text[]) as grant_types,
    coalesce(array(select jsonb_array_elements_text(c."redirectUris")), '{}'::text[]) as redirect_uris,
    c."tokenEndpointAuthMethod" as token_endpoint_auth_method,
    c.jwks::jsonb as jwks,
    c."jwksUri" as jwks_uri,
    c."applicationType" as application_type,
    coalesce(c."skipConsent", false) as skip_consent,
    app_private.oauth_client_session_handoff(c.metadata, c."grantTypes", c."applicationType") as session_handoff,
    c."clientSecret" is not null as has_secret,
    c."userId" as owner_user_id,
    c.uri,
    c."createdAt" as created_at,
    c."updatedAt" as updated_at
  from app_auth."oauthClient" c
  where app_private.require_permission('user_manage');

comment on view app_public.managed_oauth_client is E'@primaryKey client_id\n@behavior -insert -update -delete\nAn OAuth client as seen by an administrator. Secrets are never readable. Requires the `user_manage` permission (raises otherwise).';
comment on column app_public.managed_oauth_client.name is E'@behavior +attribute:orderBy\nDisplay name. Chosen by the client itself for self-registered clients and not verified.';
comment on column app_public.managed_oauth_client.kind is E'@behavior +attribute:filterBy +attribute:orderBy\nHow the client obtains tokens.';
comment on column app_public.managed_oauth_client.disabled is E'@behavior +attribute:filterBy\nDisabled clients cannot obtain or refresh tokens.';
comment on column app_public.managed_oauth_client.scopes is 'Scopes the client may request; delegated grants are further limited by the consenting user''s role.';
comment on column app_public.managed_oauth_client.token_endpoint_auth_method is 'How the client authenticates at the token endpoint; `none` for public clients, `private_key_jwt` for clients that sign assertions.';
comment on column app_public.managed_oauth_client.jwks is 'The public JWK Set a `private_key_jwt` client signs its assertions with. Null for every other client and when the set is fetched from `jwks_uri`.';
comment on column app_public.managed_oauth_client.jwks_uri is 'The https URL a `private_key_jwt` client''s public JWK Set is fetched from. Null when the set is stored in `jwks`, and for every other client.';
comment on column app_public.managed_oauth_client.application_type is 'Whether the client redirects to a `web` or a `native` target. Null for clients that never redirect.';
comment on column app_public.managed_oauth_client.skip_consent is 'Whether the client is trusted to sign people in without showing the consent screen.';
comment on column app_public.managed_oauth_client.session_handoff is 'Whether the client may trade its access token for a session in its web views. Null for clients that cannot: everything but provisioned native app clients.';
comment on column app_public.managed_oauth_client.has_secret is 'Whether the client holds a secret that can be rotated.';
comment on column app_public.managed_oauth_client.owner_user_id is 'User who registered the client. Null for provisioned clients.';
comment on column app_public.managed_oauth_client.uri is 'Homepage declared by the client. Null when not declared.';
comment on column app_public.managed_oauth_client.created_at is E'@behavior +attribute:orderBy\nWhen the client was registered.';

grant select on app_public.managed_oauth_client to ":DB_ROLE_USER";

create table app_private.oauth_grant_revocation (
  user_id    text not null references app_auth."user" ("id") on delete cascade,
  client_id  text not null references app_auth."oauthClient" ("clientId") on delete cascade,
  revoked_at timestamptz not null,
  primary key (user_id, client_id)
);

comment on table app_private.oauth_grant_revocation is 'When a user last revoked an application''s access; its tokens issued before then are refused.';

grant select on app_private.oauth_grant_revocation to ":DB_ROLE_CLIENT";

--! Included functions/managed-oauth-clients.sql
create or replace function app_public.managed_oauth_client_owner(c app_public.managed_oauth_client)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = c.owner_user_id;
end;

comment on function app_public.managed_oauth_client_owner(app_public.managed_oauth_client) is 'Profile of the user who registered the client. Null for provisioned clients.';

grant execute on function app_public.managed_oauth_client_owner(app_public.managed_oauth_client) to ":DB_ROLE_USER";

create or replace function app_private.set_oauth_client_disabled_row(p_client_id text, p_disabled boolean) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform 1 from app_auth."oauthClient" where "clientId" = p_client_id for update;
  update app_auth."oauthClient" set disabled = p_disabled, "updatedAt" = now() where "clientId" = p_client_id;
  if not found then
    return false;
  end if;
  if p_disabled then
    update app_auth."oauthRefreshToken" set revoked = now() where "clientId" = p_client_id and revoked is null;
    update app_auth."oauthAccessToken" set revoked = now() where "clientId" = p_client_id and revoked is null;
    perform app_private.notify_credential_revoked(null, p_client_id);
  end if;

  perform app_private.audit_admin('OAUTH_CLIENT_UPDATED', null, p_client_id, null,
    jsonb_build_object('disabled', p_disabled));
  return true;
end;
$$;

comment on function app_private.set_oauth_client_disabled_row(text, boolean) is 'Disables or re-enables a client, revoking its tokens on disable; false when the client does not exist. Callers, the ops CLI included, check permissions themselves.';

grant execute on function app_private.set_oauth_client_disabled_row(text, boolean) to ":DB_ROLE_CLIENT";

create or replace function app_public.set_oauth_client_disabled(p_client_id text, p_disabled boolean) returns app_public.managed_oauth_client
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');
  if not app_private.set_oauth_client_disabled_row(p_client_id, p_disabled) then
    raise exception 'OAuth client not found' using errcode = 'no_data_found';
  end if;
  return c from app_public.managed_oauth_client c where c.client_id = p_client_id;
end;
$$;

comment on function app_public.set_oauth_client_disabled(text, boolean) is 'Disables or re-enables a client; disabling also revokes its outstanding tokens. Requires the `user_manage` permission.';

grant execute on function app_public.set_oauth_client_disabled(text, boolean) to ":DB_ROLE_USER";

create or replace function app_public.delete_oauth_client(p_client_id text) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');

  delete from app_auth."oauthClient" where "clientId" = p_client_id;
  if not found then
    return false;
  end if;
  perform app_private.notify_credential_revoked(null, p_client_id);

  perform app_private.audit_admin('OAUTH_CLIENT_DELETED', null, p_client_id);
  return true;
end;
$$;

comment on function app_public.delete_oauth_client(text) is 'Deletes a client together with its tokens and consents. Requires the `user_manage` permission.';

grant execute on function app_public.delete_oauth_client(text) to ":DB_ROLE_USER";

create or replace function app_private.tg__audit_oauth_client() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.audit_admin('OAUTH_CLIENT_CREATED', null, new."clientId", null,
    jsonb_build_object('kind', app_private.oauth_client_kind(new.metadata, new."grantTypes")));
  return new;
end;
$$;

comment on function app_private.tg__audit_oauth_client() is 'Records every client that appears, whoever created it: an administrator, the ops CLI, or a connector registering itself.';

create or replace function app_private.tg__audit_client_secret() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.audit_admin('OAUTH_CLIENT_SECRET_ROTATED', null, new."clientId", null);
  return new;
end;
$$;

comment on function app_private.tg__audit_client_secret() is 'Records a replaced client secret, whether an administrator or the ops CLI rotated it.';

create or replace function app_private.tg__refuse_disabled_client_token() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform 1 from app_auth."oauthClient" c
  where c."clientId" = new."clientId" and not coalesce(c.disabled, false)
  for key share;
  if not found then
    raise exception 'OAuth client is disabled' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

comment on function app_private.tg__refuse_disabled_client_token() is 'Refuses tokens of a disabled client. Disabling locks the client row first, so a token issued meanwhile is either revoked by it or refused here.';

create or replace function app_private.tg__refuse_revoked_sign_in() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform 1 from app_auth."user" where id = new."userId" for key share;
  if exists (
    select 1 from app_private.user_access_revocation r
    where r.user_id = new."userId" and r.revoked_at > coalesce(new."authTime", new."createdAt")
  ) or exists (
    select 1 from app_private.oauth_grant_revocation g
    where g.user_id = new."userId" and g.client_id = new."clientId" and g.revoked_at >= new."createdAt"
  ) then
    raise exception 'Access was revoked after this sign-in' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

comment on function app_private.tg__refuse_revoked_sign_in() is 'Refuses refresh tokens from a sign-in before the user''s access was revoked, and tokens an application obtained before the user revoked its access. Revoking locks the user row first, so a token issued meanwhile is either revoked by it or refused here.';

create or replace function app_private.revoke_oauth_grant(p_user_id text, p_client_id text) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform 1 from app_auth."user" where id = p_user_id for update;
  insert into app_private.oauth_grant_revocation (user_id, client_id, revoked_at)
  values (p_user_id, p_client_id, now())
  on conflict (user_id, client_id) do update set revoked_at = excluded.revoked_at;
  update app_auth."oauthRefreshToken" set revoked = now()
   where "userId" = p_user_id and "clientId" = p_client_id and revoked is null;
  update app_auth."oauthAccessToken" set revoked = now()
   where "userId" = p_user_id and "clientId" = p_client_id and revoked is null;
  -- Codes are JSON in a table shared with plain values; the case keeps those from being cast.
  delete from app_auth."verification" v
   where case when pg_input_is_valid(v.value, 'jsonb')
     then v.value::jsonb @> jsonb_build_object('type', 'authorization_code',
       'userId', p_user_id, 'query', jsonb_build_object('client_id', p_client_id))
   end;
  perform app_private.notify_credential_revoked(p_user_id, p_client_id);
end;
$$;

comment on function app_private.revoke_oauth_grant(text, text) is 'Ends what a user granted an application: refuses its tokens issued until now, revokes its refresh tokens and drops its pending authorization codes.';

create or replace function app_private.revoke_user_grants(p_user_id text) returns void
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.revoke_oauth_grant(p_user_id, g.client_id)
  from (
    select c."clientId" as client_id from app_auth."oauthConsent" c where c."userId" = p_user_id
    union
    select t."clientId" from app_auth."oauthRefreshToken" t where t."userId" = p_user_id and t.revoked is null
    union
    select t."clientId" from app_auth."oauthAccessToken" t where t."userId" = p_user_id and t.revoked is null
    union
    -- Such a client leaves no trace of the users it signed in without `offline_access`.
    select c."clientId" from app_auth."oauthClient" c where c."skipConsent"
  ) g;
$$;

comment on function app_private.revoke_user_grants(text) is 'Ends what a user granted to any application; their own sessions stay. Consents are kept, so an application can sign the user in again without asking.';

grant execute on function app_private.revoke_user_grants(text) to ":DB_ROLE_CLIENT";

create or replace function app_private.tg__revoke_oauth_grant() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if OLD."userId" is null
    or not exists (select 1 from app_auth."user" u where u.id = OLD."userId")
    or not exists (select 1 from app_auth."oauthClient" c where c."clientId" = OLD."clientId")
  then
    return OLD;
  end if;
  perform app_private.revoke_oauth_grant(OLD."userId", OLD."clientId");
  return OLD;
end;
$$;

comment on function app_private.tg__revoke_oauth_grant() is 'Revoking a consent ends the grant behind it. Skipped when the user or the application is being deleted.';
--! EndIncluded functions/managed-oauth-clients.sql

--! Included functions/authorized-apps.sql
create or replace function app_public.revoke_app_access(p_client_id text) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_user_id text := app_private.own_session_user_id();
begin
  if not exists (select 1 from app_public.authorized_app where client_id = p_client_id) then
    return false;
  end if;
  delete from app_auth."oauthConsent" where "userId" = v_user_id and "clientId" = p_client_id;
  if not found then
    perform app_private.revoke_oauth_grant(v_user_id, p_client_id);
    perform app_private.audit_admin('OAUTH_CONSENT_REVOKED', v_user_id, p_client_id, null, null, v_user_id);
  end if;
  return true;
end;
$$;

comment on function app_public.revoke_app_access(text) is 'Revokes an application''s access for the signed-in user: ends its consent, its tokens and its pending authorization codes, and closes its open connections. False when the user has not authorized the application. Requires a signed-in session; a delegated access token cannot call it.';

grant execute on function app_public.revoke_app_access(text) to ":DB_ROLE_USER";
--! EndIncluded functions/authorized-apps.sql

-- Rotation keeps the replaced token rows for weeks; lookups only ever want the live one.
create index oauth_refresh_token_live_idx on app_auth."oauthRefreshToken" ("userId", "clientId")
  where revoked is null;

-- Apps that skip consent have no consent row, so their live refresh tokens stand in for it.
create view app_public.authorized_app as
  with me as (select app_private.own_session_user_id() as user_id),
  consents as (
    select c."clientId" as client_id, c.scopes, c."createdAt" as granted_at
      from app_auth."oauthConsent" c, me
     where c."userId" = me.user_id
  ),
  tokens as (
    select t."clientId" as client_id,
           (array_agg(t.scopes order by t."createdAt" desc))[1] as scopes,
           min(t."createdAt") as first_at,
           max(t."createdAt") as last_at
      from app_auth."oauthRefreshToken" t, me
     where t."userId" = me.user_id and t.revoked is null and t."expiresAt" > now()
     group by t."clientId"
  )
  select
    client_id,
    cl.name,
    array(select jsonb_array_elements_text(coalesce(c.scopes, t.scopes))) as scopes,
    coalesce(c.granted_at, t.first_at) as granted_at,
    t.last_at as last_used_at
  from consents c
  full join tokens t using (client_id)
  join app_auth."oauthClient" cl on cl."clientId" = client_id;

comment on view app_public.authorized_app is E'@primaryKey client_id\n@behavior -insert -update -delete\nAn application the signed-in user has authorized to act on their behalf. Requires a signed-in session (raises for delegated access tokens).';
comment on column app_public.authorized_app.name is 'Display name. Chosen by the application itself for self-registered applications and not verified.';
comment on column app_public.authorized_app.scopes is 'What the user granted the application.';
comment on column app_public.authorized_app.granted_at is E'@behavior +attribute:orderBy\nWhen the user first authorized the application.';
comment on column app_public.authorized_app.last_used_at is E'@behavior +attribute:orderBy\nWhen the application last obtained a token. Null once none of its tokens is live.';

grant select on app_public.authorized_app to ":DB_ROLE_USER";

create trigger _900_audit
  after insert on app_auth."oauthClient"
  for each row execute function app_private.tg__audit_oauth_client();


create trigger _900_audit_secret
  after update of "clientSecret" on app_auth."oauthClient"
  for each row when (new."clientSecret" is distinct from old."clientSecret")
  execute function app_private.tg__audit_client_secret();


create trigger _200_revoke_grant
  after delete on app_auth."oauthConsent"
  for each row execute function app_private.tg__revoke_oauth_grant();

create trigger _900_audit_consent
  after insert or update of scopes or delete on app_auth."oauthConsent"
  for each row execute function app_private.tg__audit_oauth_consent();


--! Included functions/service-identity.sql
create or replace function app_private.retire_service_identity(p_client_id text, p_reason text) returns void
language sql volatile security definer set search_path = pg_catalog, public as $$
  update app_auth."user"
  set banned = true, "banReason" = p_reason, "banExpires" = null, "updatedAt" = now()
  where id = p_client_id and role = 'service' and not coalesce(banned, false);
$$;

comment on function app_private.retire_service_identity(text, text) is 'Bans the service identity of a client that no longer acts as a machine; the row stays so recorded actions keep their actor.';

create or replace function app_private.tg__sync_service_identity() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if tg_op = 'DELETE' then
    perform app_private.retire_service_identity(old."clientId", 'OAuth client deleted');
    return old;
  end if;
  if app_private.oauth_client_kind(new.metadata, new."grantTypes") <> 'machine' then
    perform app_private.retire_service_identity(new."clientId", 'No longer a machine client');
    return new;
  end if;

  insert into app_auth."user" (id, name, email, "emailVerified", role, banned, "createdAt", "updatedAt")
  values (new."clientId", coalesce(nullif(new.name, ''), new."clientId"), new."clientId" || '@machine.invalid',
    false, 'service', false, now(), now())
  on conflict (id) do update
    set name = excluded.name, banned = false, "banReason" = null, "banExpires" = null, "updatedAt" = now()
    where app_auth."user".role = 'service';
  if not found then
    raise exception 'Client id % is already taken by a user account', new."clientId" using errcode = 'unique_violation';
  end if;
  return new;
end;
$$;

comment on function app_private.tg__sync_service_identity() is 'Keeps one `service` user per machine client, which its actions are attributed to. Recreating a deleted client revives its user.';

create or replace function app_private.tg__refuse_service_sign_in() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if exists (select 1 from app_auth."user" where id = new."userId" and role = 'service') then
    raise exception 'A machine client identity cannot sign in' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

comment on function app_private.tg__refuse_service_sign_in() is 'Refuses sessions, linked accounts and passkeys for service identities, whichever sign-in path creates them.';
--! EndIncluded functions/service-identity.sql

create trigger _100_service_identity
  after insert or update of name, metadata, "grantTypes" or delete on app_auth."oauthClient"
  for each row execute function app_private.tg__sync_service_identity();

create trigger _100_refuse_service_sign_in
  before insert on app_auth."session"
  for each row execute function app_private.tg__refuse_service_sign_in();

create trigger _100_refuse_service_sign_in
  before insert on app_auth."account"
  for each row execute function app_private.tg__refuse_service_sign_in();

create trigger _100_refuse_service_sign_in
  before insert on app_auth."passkey"
  for each row execute function app_private.tg__refuse_service_sign_in();

create trigger _200_refuse_disabled_client
  before insert on app_auth."oauthRefreshToken"
  for each row execute function app_private.tg__refuse_disabled_client_token();

create trigger _200_refuse_disabled_client
  before insert on app_auth."oauthAccessToken"
  for each row execute function app_private.tg__refuse_disabled_client_token();

create trigger _200_refuse_revoked_sign_in
  before insert on app_auth."oauthRefreshToken"
  for each row execute function app_private.tg__refuse_revoked_sign_in();

--! split: 30-audit-timeline.sql
create type app_public.audit_target_kind as enum (
  'page', 'symbol', 'collection_item', 'variant', 'template', 'asset', 'publish',
  'user', 'oauth_client', 'identity_provider', 'auth_settings'
);

comment on type app_public.audit_target_kind is 'What an audit event happened to. `page` and `symbol` events, except their permanent deletion from the trash, and `collection_item` events of a publish are derived from publish operations, the rest from `AuditLog` rows.';

create type app_public.audit_event_action as enum (
  'created', 'updated', 'moved', 'renamed', 'deleted', 'uploaded',
  'published', 'unpublished', 'publish_applied', 'publish_failed',
  'invited', 'invite_resent', 'invite_revoked', 'role_changed',
  'banned', 'unbanned', 'sessions_revoked', 'secret_rotated',
  'consent_granted', 'consent_revoked', 'restored', 'purged', 'replaced'
);

comment on type app_public.audit_event_action is 'What happened, normalised across target kinds so one filter covers the whole timeline.';

create type app_public.audit_event_sort as enum ('occurred_at', 'actor', 'target_kind', 'action');

comment on type app_public.audit_event_sort is 'Sort field for the audit timeline. `actor` orders by the acting user''s name, system actions last.';

create type app_private.audit_event_detail as (
  audit_id uuid, target_id text, name text, slug_path text, node_type text, document_id uuid, node_id uuid,
  variant_id uuid, asset_id uuid, publish_operation_id uuid, history_id uuid,
  target_user_id text, target_client_id text, target_provider_id text, summary jsonb
);

--! Included functions/audit-timeline.sql
create or replace function app_private.audit_event_action(p app_public.audit_action)
returns app_public.audit_event_action
language sql immutable parallel safe as $$
  select case p
    when 'PUBLISH_APPLIED' then 'publish_applied'
    when 'PUBLISH_FAILED' then 'publish_failed'
    when 'TEMPLATE_CREATED' then 'created'
    when 'TEMPLATE_UPDATED' then 'updated'
    when 'TEMPLATE_MOVED' then 'moved'
    when 'TEMPLATE_RENAMED' then 'renamed'
    when 'TEMPLATE_DELETED' then 'deleted'
    when 'TEMPLATE_PURGED' then 'purged'
    when 'PAGE_PURGED' then 'purged'
    when 'SYMBOL_PURGED' then 'purged'
    when 'ASSET_CREATED' then 'created'
    when 'ASSET_UPDATED' then 'updated'
    when 'ASSET_MOVED' then 'moved'
    when 'ASSET_RENAMED' then 'renamed'
    when 'ASSET_DELETED' then 'deleted'
    when 'ASSET_UPLOADED' then 'uploaded'
    when 'ASSET_METADATA_UPDATED' then 'updated'
    when 'ASSET_PURGED' then 'purged'
    when 'ASSET_REPLACED' then 'replaced'
    when 'ASSET_VERSION_RESTORED' then 'restored'
    when 'USER_CREATED' then 'created'
    when 'USER_INVITED' then 'invited'
    when 'INVITE_RESENT' then 'invite_resent'
    when 'INVITE_REVOKED' then 'invite_revoked'
    when 'USER_ROLE_CHANGED' then 'role_changed'
    when 'USER_BANNED' then 'banned'
    when 'USER_UNBANNED' then 'unbanned'
    when 'USER_SESSIONS_REVOKED' then 'sessions_revoked'
    when 'USER_DELETED' then 'deleted'
    when 'IDENTITY_PROVIDER_CREATED' then 'created'
    when 'IDENTITY_PROVIDER_UPDATED' then 'updated'
    when 'IDENTITY_PROVIDER_DELETED' then 'deleted'
    when 'OAUTH_CLIENT_CREATED' then 'created'
    when 'OAUTH_CLIENT_SECRET_ROTATED' then 'secret_rotated'
    when 'OAUTH_CLIENT_UPDATED' then 'updated'
    when 'OAUTH_CLIENT_DELETED' then 'deleted'
    when 'AUTH_SETTINGS_UPDATED' then 'updated'
    when 'OAUTH_CONSENT_GRANTED' then 'consent_granted'
    when 'OAUTH_CONSENT_REVOKED' then 'consent_revoked'
    when 'VARIANT_CREATED' then 'created'
    when 'VARIANT_UPDATED' then 'updated'
    when 'VARIANT_DELETED' then 'deleted'
    when 'COLLECTION_ITEM_CREATED' then 'created'
    when 'COLLECTION_ITEM_UPDATED' then 'updated'
    when 'COLLECTION_ITEM_MOVED' then 'moved'
    when 'COLLECTION_ITEM_DELETED' then 'deleted'
    when 'COLLECTION_ITEM_RESTORED' then 'restored'
    when 'COLLECTION_ITEM_PURGED' then 'purged'
  end::app_public.audit_event_action
$$;

create or replace function app_private.publish_op_event_action(p app_public.publish_op_kind)
returns app_public.audit_event_action
language sql immutable parallel safe as $$
  select case p
    when 'add' then 'created'
    when 'move' then 'moved'
    when 'rename_slug' then 'renamed'
    when 'update_metadata' then 'updated'
    when 'delete' then 'deleted'
    when 'publish_content' then 'published'
    when 'unpublish' then 'unpublished'
  end::app_public.audit_event_action
$$;

create or replace function app_private.admin_audit_target_kind(p app_public.audit_action)
returns app_public.audit_target_kind
language sql immutable parallel safe as $$
  select case
    when p in ('USER_CREATED', 'USER_INVITED', 'INVITE_RESENT', 'INVITE_REVOKED', 'USER_ROLE_CHANGED',
               'USER_BANNED', 'USER_UNBANNED', 'USER_SESSIONS_REVOKED', 'USER_DELETED') then 'user'
    when p in ('IDENTITY_PROVIDER_CREATED', 'IDENTITY_PROVIDER_UPDATED', 'IDENTITY_PROVIDER_DELETED') then 'identity_provider'
    when p = 'AUTH_SETTINGS_UPDATED' then 'auth_settings'
    else 'oauth_client'
  end::app_public.audit_target_kind
$$;

create or replace function app_private.audit_log_target_kind(p_entity_type app_public.audit_entity_type, p_action app_public.audit_action)
returns app_public.audit_target_kind
language sql immutable parallel safe as $$
  select case p_entity_type
    when 'admin' then app_private.admin_audit_target_kind(p_action)
    when 'template' then 'template'::app_public.audit_target_kind
    when 'asset' then 'asset'::app_public.audit_target_kind
    when 'variant' then 'variant'::app_public.audit_target_kind
    when 'publish' then 'publish'::app_public.audit_target_kind
    when 'collection_item' then 'collection_item'::app_public.audit_target_kind
    when 'content_node' then case p_action when 'SYMBOL_PURGED' then 'symbol' else 'page' end::app_public.audit_target_kind
  end
$$;

create or replace function app_private.publish_tree_target_kind(p app_public.publish_tree_kind)
returns app_public.audit_target_kind
language sql immutable parallel safe as $$
  select case p when 'document' then 'page' when 'symbol' then 'symbol' when 'collection' then 'collection_item' end::app_public.audit_target_kind
$$;

-- Only the sort and filter columns of every source, one plain table per arm
-- with the arm predicates outside the union, so a page merges the per-arm
-- indexes; `row_id` keys the detail lookup.
create or replace view app_private.audit_event_core as
select s.source, s.row_id, s.id, s.occurred_at, s.target_kind, s.action, s.audit_action,
       s.actor_user_id, s.actor_client_id, s.publish_id, s.entity_id, s.op_target_id, s.document_ref
from (
  select 'log'::text as source, l.id as row_id, l.id, l.created_at as occurred_at,
         app_private.audit_log_target_kind(l.entity_type, l.action) as target_kind,
         app_private.audit_event_action(l.action) as action, l.action as audit_action, l.user_id as actor_user_id,
         l.client_id as actor_client_id,
         case when l.entity_type = 'publish' then l.entity_id end as publish_id,
         l.entity_id, null::uuid as op_target_id, null::uuid as document_ref,
         null::app_public.publish_op_kind as operation, null::app_public.publish_op_status as status, false as cancelled,
         null::app_public.publish_tree_kind as tree
  from app_public.audit_log l
  union all
  select 'tree', po.id, po.id, po.created_at, app_private.publish_tree_target_kind(po.tree),
         app_private.publish_op_event_action(po.operation), null, po.created_by, po.created_via, po.publish_id, null,
         po.target_id, po.document_ref, po.operation, po.status, po.payload ? 'deleted_at', po.tree
  from app_public.publish_operation po
  union all
  select 'cancel', po.id, md5(po.id::text || ':deleted')::uuid, (po.payload->>'deleted_at')::timestamptz,
         app_private.publish_tree_target_kind(po.tree), 'deleted', null, nullif(po.payload->>'deleted_by', ''),
         nullif(po.payload->>'deleted_via', ''), po.publish_id,
         null, po.target_id, nullif(po.payload->>'document_id', '')::uuid,
         po.operation, po.status, po.payload ? 'deleted_at', po.tree
  from app_public.publish_operation po
  union all
  select 'content', po.id, po.id, po.applied_at, app_private.publish_tree_target_kind(po.tree),
         app_private.publish_op_event_action(po.operation), null, po.applied_by, po.applied_via, po.publish_id, null,
         po.target_id, null, po.operation, po.status, false, po.tree
  from app_public.publish_operation po
) s
-- Collection ops are all content events. The raw `tree` column: the kind function per
-- drafted op cost a count 9 ms on 12k ops.
where (s.source <> 'tree' or (
    s.operation not in ('publish_content', 'unpublish') and s.status <> 'failed' and s.tree <> 'collection'
    and (s.status <> 'skipped' or (s.operation = 'add' and s.cancelled))))
  and (s.source <> 'cancel' or (s.operation = 'add' and s.status = 'skipped' and s.cancelled))
  and (s.source <> 'content' or ((s.operation in ('publish_content', 'unpublish') or s.tree = 'collection') and s.status = 'applied'));

comment on view app_private.audit_event_core is 'The audit timeline before name resolution: `audit_log` rows plus the page and symbol events derived from publish operations and the collection item operations publishes applied, with `row_id` keying the source row.';

-- One small lookup per event kind, so a call costs a few index probes. Called
-- from the select list of `audit_events` and so only for the rows a page returns.
create or replace function app_private.audit_event_detail_of(p_source text, p_target_kind app_public.audit_target_kind, p_row_id uuid)
returns app_private.audit_event_detail
language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  r app_private.audit_event_detail;
  po app_public.publish_operation;
begin
  if p_source = 'log' then
    if p_target_kind = 'template' then
      select l.id as audit_id, l.entity_id::text as target_id,
             coalesce(nullif(d.name, ''), d.slug) as name, d.slug_path, d.node_type, d.document_id,
             l.entity_id as node_id, null::uuid as variant_id, null::uuid as asset_id,
             null::uuid as publish_operation_id, null::uuid as history_id,
             null::text as target_user_id, null::text as target_client_id, null::text as target_provider_id,
             jsonb_strip_nulls(jsonb_build_object('previousSlugPath', d.old_slug_path, 'parentId', d.parent_id)) as summary
      into r
      from app_public.audit_log l join app_public.audit_template_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    elsif p_target_kind = 'asset' then
      select l.id, l.entity_id::text, coalesce(nullif(d.name, ''), d.slug), d.slug_path, d.node_type, null,
             nullif(l.entity_id, d.asset_id),
             null, d.asset_id, null, null, null, null, null,
             jsonb_strip_nulls(jsonb_build_object('previousSlugPath', d.old_slug_path, 'parentId', d.parent_id))
      into r
      from app_public.audit_log l join app_public.audit_asset_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    elsif p_target_kind in ('page', 'symbol') then
      select l.id, l.entity_id::text, coalesce(nullif(d.name, ''), d.slug), d.slug_path, d.node_type, d.document_id,
             nullif(l.entity_id, d.document_id),
             null, null, null, null, null, null, null,
             jsonb_strip_nulls(jsonb_build_object('parentId', d.parent_id))
      into r
      from app_public.audit_log l join app_public.audit_content_node_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    elsif p_target_kind = 'variant' then
      select l.id, l.entity_id::text, d.display_name, null, null, d.document_id, null, l.entity_id, null, null, null, null, null, null,
             jsonb_strip_nulls(jsonb_build_object(
               'startAt', d.start_at, 'endAt', d.end_at, 'orderIndex', d.order_index,
               'previousDisplayName', d.old_display_name, 'previousStartAt', d.old_start_at,
               'previousEndAt', d.old_end_at, 'previousOrderIndex', d.old_order_index))
      into r
      from app_public.audit_log l join app_public.audit_variant_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    elsif p_target_kind = 'collection_item' then
      select l.id, l.entity_id::text, nullif(d.title, ''), null, null, null, null, null, null, null, null, null, null, null,
             jsonb_build_object('collection', d.collection_name)
      into r
      from app_public.audit_log l join app_public.audit_collection_item_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    elsif p_target_kind = 'publish' then
      select l.id, l.entity_id::text, nullif(d.comment, ''), null, null, null, null, null, null, null, null, null, null, null,
             jsonb_build_object(
               'opCount', d.op_count, 'appliedCount', d.applied_count, 'failedCount', d.failed_count,
               'skippedCount', d.skipped_count, 'affectedDocCount', cardinality(d.affected_docs), 'contributors', d.contributors)
      into r
      from app_public.audit_log l join app_public.audit_publish_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    else
      select l.id, coalesce(d.target_client_id, d.target_user_id, d.target_provider_id),
             case
               when d.target_client_id is not null then coalesce(c.name, d.target_client_id)
               when d.target_user_id is not null then coalesce(u.name, d.detail->>'name', d.detail->>'email', d.target_user_id)
               when d.target_provider_id is not null then coalesce(p."displayName", d.target_provider_id)
             end,
             null, null, null, null, null, null, null, null,
             d.target_user_id, d.target_client_id, d.target_provider_id,
             coalesce(d.detail, '{}'::jsonb)
               || jsonb_strip_nulls(jsonb_build_object('email', coalesce(u.email, d.detail->>'email')))
      into r
      from app_public.audit_log l join app_public.audit_admin_detail d on d.audit_id = l.id
      left join app_auth."user" u on u.id = d.target_user_id
      left join app_auth."oauthClient" c on c."clientId" = d.target_client_id
      left join app_auth."ssoProvider" p on p."providerId" = d.target_provider_id
      where l.id = p_row_id;
    end if;
    return r;
  end if;

  select * into po from app_public.publish_operation where id = p_row_id;
  if p_target_kind = 'collection_item' then
    select (select apd.audit_id from app_public.audit_publish_detail apd where apd.publish_id = po.publish_id),
           po.target_id::text, nullif(po.payload->>'title', ''), null, null, null, null, null, null,
           po.id, null, null, null, null,
           jsonb_strip_nulls(jsonb_build_object(
             'collection', po.payload->>'collection', 'draft', case when po.status <> 'applied' then true end))
    into r;
  elsif p_source = 'tree' then
    select apd.audit_id, po.target_id::text,
           coalesce(nullif(n.name, ''), nullif(po.payload->>'name', ''), nullif(po.before_tree_state->>'name', ''),
                    nullif(po.deleted_subtree_snapshot->0->'tree_row'->>'name', ''), nullif(po.expected_prior_state->>'name', ''),
                    n.slug, po.payload->>'slug', po.expected_prior_state->>'slug'),
           coalesce(n.slug_path, po.deleted_subtree_snapshot->0->'tree_row'->>'slug_path', po.payload->>'slug', po.expected_prior_state->>'slug'),
           coalesce(n.node_type, po.payload->>'node_type', po.before_tree_state->>'node_type',
                    po.deleted_subtree_snapshot->0->'tree_row'->>'node_type', po.expected_prior_state->>'node_type'),
           coalesce(n.document_id, nullif(po.payload->>'document_id', '')::uuid, nullif(po.before_tree_state->>'document_id', '')::uuid,
                    nullif(po.expected_prior_state->>'document_id', '')::uuid),
           po.target_id, null, null, po.id, null, null, null, null,
           jsonb_strip_nulls(jsonb_build_object(
             'newSlug', po.payload->>'new_slug', 'previousSlug', po.expected_prior_state->>'slug',
             'newParentId', po.payload->>'new_parent_id', 'previousParentId', po.expected_prior_state->>'parent_id',
             'draft', case when (po.status <> 'applied') then true end))
    into r
    from (select 1) x
    left join app_public.audit_publish_detail apd on apd.publish_id = po.publish_id
    left join lateral (
      select t.name, t.slug, t.slug_path, t.node_type, t.document_id
      from app_private.content_tree_node t
      where t.tree = po.tree::text::app_public.tree_kind and t.id = po.target_id
    ) n on true;
  elsif p_source = 'cancel' then
    select null, po.target_id::text, coalesce(nullif(po.payload->>'name', ''), po.payload->>'slug'), po.payload->>'slug',
           po.payload->>'node_type', nullif(po.payload->>'document_id', '')::uuid,
           po.target_id, null, null, po.id, null, null, null, null, jsonb_build_object('draft', true)
    into r;
  else
    select apd.audit_id, po.target_id::text,
           coalesce(nullif(n.name, ''), n.slug, nullif(dn.state->>'name', ''), dn.state->>'slug'),
           coalesce(n.slug_path, dn.state->>'slug_path', dn.state->>'slug'),
           coalesce(n.node_type, dn.state->>'node_type'),
           coalesce(v.document_id, h.document_id, n.document_id),
           coalesce(n.id, dn.target_id), po.target_id, null, po.id, h.id, null, null, null,
           jsonb_strip_nulls(jsonb_build_object('draftedAt', po.created_at, 'variantName', coalesce(v.display_name, (
             select vd.display_name
             from app_public.audit_log l join app_public.audit_variant_detail vd on vd.audit_id = l.id
             where l.entity_type = 'variant' and l.entity_id = po.target_id
             order by l.created_at desc, l.id desc limit 1))))
    into r
    from (select 1) x
    left join app_public.audit_publish_detail apd on apd.publish_id = po.publish_id
    left join app_public.document_variant v on v.id = po.target_id
    left join lateral (
      select t.id, t.name, t.slug, t.slug_path, t.node_type, t.document_id
      from app_private.content_tree_node t
      where t.tree = po.tree::text::app_public.tree_kind and t.document_id = v.document_id
      order by t.id limit 1
    ) n on true
    left join lateral (
      select h.id, h.document_id from app_public.document_publish_history h
      where h.publish_id = po.publish_id and h.variant_id = po.target_id
      order by h.created_at desc, h.id desc limit 1
    ) h on true
    -- A deleted node keeps its last state in the trash.
    left join lateral (
      select del.target_id, coalesce(del.deleted_subtree_snapshot->0->'tree_row', del.expected_prior_state) as state
      from app_public.publish_operation del
      where n.id is null and del.operation = 'delete' and del.status = 'applied'
        and del.expected_prior_state->>'document_id' = v.document_id::text
      order by del.publish_id desc, del.id desc limit 1
    ) dn on true;
  end if;
  return r;
end;
$$;

create or replace view app_public.audit_event as
select c.id, c.occurred_at, c.target_kind, c.action, c.audit_action, c.actor_user_id,
       nullif(c.actor_client_id, c.actor_user_id) as via_client_id,
       d.audit_id, d.target_id, d.name, d.slug_path, d.node_type, d.document_id, d.node_id,
       d.variant_id, d.asset_id, c.publish_id, d.publish_operation_id, d.history_id,
       d.target_user_id, d.target_client_id, d.target_provider_id, d.summary
from app_private.audit_event_core c
cross join lateral app_private.audit_event_detail_of(c.source, c.target_kind, c.row_id) d
where app_private.require_permission('audit_read');

comment on view app_public.audit_event is E'@interface mode:single type:target_kind\n@type page name:AuditPageEvent attributes:document_id,node_id,slug_path,node_type,variant_id,publish_id,publish_operation_id,history_id\n@type symbol name:AuditSymbolEvent attributes:document_id,node_id,slug_path,node_type,variant_id,publish_id,publish_operation_id,history_id\n@type collection_item name:AuditCollectionItemEvent attributes:publish_id,publish_operation_id\n@type variant name:AuditVariantEvent attributes:document_id,variant_id\n@type template name:AuditTemplateEvent attributes:document_id,node_id,slug_path,node_type\n@type asset name:AuditAssetEvent attributes:asset_id,node_id,slug_path,node_type\n@type publish name:AuditPublishEvent attributes:publish_id\n@type user name:AuditUserEvent attributes:target_user_id\n@type oauth_client name:AuditOauthClientEvent attributes:target_client_id,target_user_id\n@type identity_provider name:AuditIdentityProviderEvent attributes:target_provider_id\n@type auth_settings name:AuditAuthSettingsEvent\n@primaryKey id\n@behavior -insert -update -delete -query:resource:list -query:resource:connection -query:resource:single -totalCount\nOne entry of the unified audit timeline: `AuditLog` rows plus page and symbol changes and applied collection item operations derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`.';
comment on column app_public.audit_event.id is 'The `AuditLog` row id, or the `PublishOperation` id for the page and symbol events derived from publish operations and collection item events of a publish.';
comment on column app_public.audit_event.occurred_at is 'When the change took effect.';
comment on column app_public.audit_event.audit_action is 'The underlying `AuditLog` action. Null for collection item events of a publish and for page and symbol events other than `purged`, which have no audit row of their own.';
comment on column app_public.audit_event.actor_user_id is 'Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI.';
comment on column app_public.audit_event.via_client_id is 'The OAuth client the actor acted through, including the app a session was handed off from. Null for sessions someone signed in to directly and for system actions, and for machine clients, which appear as the actor themselves.';
comment on column app_public.audit_event.audit_id is 'The `AuditLog` row backing this event; for page and symbol events and collection item events of a publish the row of the publish that applied them. Null while unpublished and once that row was pruned.';
comment on column app_public.audit_event.target_id is 'Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings.';
comment on column app_public.audit_event.name is 'Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known.';
comment on column app_public.audit_event.slug_path is 'Slug path of the tree node at the time of the event. Null for folders without one and once nothing is known.';
comment on column app_public.audit_event.node_type is '`folder` or the tree''s leaf kind (`document`, `symbol`, `template`, `asset`).';
comment on column app_public.audit_event.document_id is 'The affected document. Null once nothing is known.';
comment on column app_public.audit_event.node_id is 'The affected tree node. Null for content-only events on documents whose node is gone, for purged documents that had no node, and for asset upload and metadata events.';
comment on column app_public.audit_event.variant_id is 'The affected variant: the changed variant for variant events, the published or unpublished variant for content events. Null for tree events.';
comment on column app_public.audit_event.asset_id is 'The affected asset. Null for folders.';
comment on column app_public.audit_event.publish_id is 'The publish this event belongs to.';
comment on column app_public.audit_event.publish_operation_id is 'The publish operation behind a page, symbol or collection item event.';
comment on column app_public.audit_event.history_id is 'The `DocumentPublishHistory` row written by a content event. Null for tree events and once the row was pruned.';
comment on column app_public.audit_event.target_user_id is 'The affected user; for consent events the consenting user.';
comment on column app_public.audit_event.target_client_id is 'The affected OAuth client.';
comment on column app_public.audit_event.target_provider_id is 'The affected identity provider.';
comment on column app_public.audit_event.summary is 'Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user''s `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet.';

create or replace function app_public.audit_event_actor(e app_public.audit_event)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = e.actor_user_id;
end;

create or replace function app_public.audit_event_via_client(e app_public.audit_event)
returns app_public.oauth_client_profile stable
begin atomic
  select p.* from app_public.oauth_client_profile p where p."clientId" = e.via_client_id;
end;

create or replace function app_public.audit_event_page_node(e app_public.audit_event)
returns app_public.document_tree stable
begin atomic
  select t.* from app_public.document_tree t where e.target_kind = 'page' and t.id = e.node_id;
end;

create or replace function app_public.audit_event_symbol_node(e app_public.audit_event)
returns app_public.symbol_tree stable
begin atomic
  select t.* from app_public.symbol_tree t where e.target_kind = 'symbol' and t.id = e.node_id;
end;

create or replace function app_public.audit_event_template_node(e app_public.audit_event)
returns app_public.template_tree stable
begin atomic
  select t.* from app_public.template_tree t where e.target_kind = 'template' and t.id = e.node_id;
end;

create or replace function app_public.audit_event_asset_node(e app_public.audit_event)
returns app_public.asset_tree stable
begin atomic
  select t.* from app_public.asset_tree t where t.id = e.node_id;
end;

create or replace function app_public.audit_event_asset(e app_public.audit_event)
returns app_public.asset stable
begin atomic
  select a.* from app_public.asset a where a.id = e.asset_id;
end;

create or replace function app_public.audit_event_variant(e app_public.audit_event)
returns app_public.document_variant stable
begin atomic
  select v.* from app_public.document_variant v where v.id = e.variant_id;
end;

create or replace function app_public.audit_event_publish_operation(e app_public.audit_event)
returns app_public.publish_operation stable
begin atomic
  select po.* from app_public.publish_operation po where po.id = e.publish_operation_id;
end;

create or replace function app_public.audit_event_publish_detail(e app_public.audit_event)
returns app_public.audit_publish_detail stable
begin atomic
  select d.* from app_public.audit_publish_detail d
  where d.publish_id = e.publish_id and e.publish_id is not null;
end;

create or replace function app_public.audit_event_target_user(e app_public.audit_event)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = e.target_user_id;
end;

comment on function app_public.audit_event_actor(app_public.audit_event) is 'The user who performed the action. Null for system actions.';
comment on function app_public.audit_event_via_client(app_public.audit_event) is 'The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is.';
comment on function app_public.audit_event_page_node(app_public.audit_event) is 'The live page tree node of a page event. Null once the node was deleted.';
comment on function app_public.audit_event_symbol_node(app_public.audit_event) is 'The live symbol tree node of a symbol event. Null once the node was deleted.';
comment on function app_public.audit_event_template_node(app_public.audit_event) is 'The live template tree node of a template event. Null once the node was deleted.';
comment on function app_public.audit_event_asset_node(app_public.audit_event) is 'The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted.';
comment on function app_public.audit_event_asset(app_public.audit_event) is 'The asset of an asset event. Null for folders and once the asset was purged.';
comment on function app_public.audit_event_variant(app_public.audit_event) is 'The variant of a variant or content event. Null once the variant was deleted.';
comment on function app_public.audit_event_publish_operation(app_public.audit_event) is 'The applied publish operation behind a page, symbol or collection item event. Null for other events.';
comment on function app_public.audit_event_publish_detail(app_public.audit_event) is 'The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned.';
comment on function app_public.audit_event_target_user(app_public.audit_event) is 'The affected user of a user or consent event. Null once the user was deleted.';

-- Plain SQL (no security definer, no search_path) so the planner inlines it
-- into both callers; the arm predicates then reach the per-arm indexes.
create or replace function app_private.audit_event_matches(
  p_actor_user_id text,
  p_target_kind app_public.audit_target_kind,
  p_action app_public.audit_event_action,
  p_target_id text,
  p_document_id uuid,
  p_publish_id uuid,
  p_from timestamptz,
  p_to timestamptz
) returns setof app_private.audit_event_core
language sql stable as $$
  select c.*
  from app_private.audit_event_core c
  where app_private.require_permission('audit_read')
    and (p_actor_user_id is null or c.actor_user_id = p_actor_user_id)
    and (p_target_kind is null or c.target_kind = p_target_kind)
    and (p_action is null or c.action = p_action)
    and (p_publish_id is null or c.publish_id = p_publish_id)
    and (p_from is null or c.occurred_at >= p_from)
    and (p_to is null or c.occurred_at < p_to)
    and (p_target_id is null
      or c.op_target_id::text = p_target_id
      or (c.source = 'log' and c.target_kind in ('page', 'symbol', 'template', 'asset', 'variant', 'publish', 'collection_item') and c.entity_id::text = p_target_id)
      or (c.source = 'log' and c.target_kind in ('user', 'oauth_client', 'identity_provider') and exists (
        select 1 from app_public.audit_admin_detail ad
        where ad.audit_id = c.id and p_target_id in (ad.target_user_id, ad.target_client_id, ad.target_provider_id))))
    -- `is not null` folds each arm's null placeholders away, so every alternative stays an index lookup.
    and (p_document_id is null
      or (c.document_ref is not null and c.document_ref = p_document_id)
      or (c.op_target_id is not null and c.op_target_id = any (array(
        select v.id from app_public.document_variant v where v.document_id = p_document_id
        union all
        select t.id from app_private.content_tree_node t
        where t.tree in ('document', 'symbol') and t.document_id = p_document_id)))
      or (c.source = 'log' and c.target_kind in ('page', 'symbol', 'template', 'variant') and c.id = any (array(
        select d.audit_id from app_public.audit_content_node_detail d where d.document_id = p_document_id
        union all
        select d.audit_id from app_public.audit_template_detail d where d.document_id = p_document_id
        union all
        select d.audit_id from app_public.audit_variant_detail d where d.document_id = p_document_id))))
$$;

comment on function app_private.audit_event_matches(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz) is 'The timeline events matching the filters of `audit_events`, unordered. Requires the `audit_read` permission (raises otherwise).';


-- The detail lookup sits in the select list of the ordered subquery, which
-- Postgres evaluates after the sort and limit, so a page resolves names for
-- its own rows only.
create or replace function app_public.audit_events(
  p_actor_user_id text default null,
  p_target_kind app_public.audit_target_kind default null,
  p_action app_public.audit_event_action default null,
  p_target_id text default null,
  p_document_id uuid default null,
  p_publish_id uuid default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_sort app_public.audit_event_sort default 'occurred_at',
  p_desc boolean default true
) returns setof app_public.audit_event
language sql stable as $$
  select x.id, x.occurred_at, x.target_kind, x.action, x.audit_action, x.actor_user_id,
         nullif(x.actor_client_id, x.actor_user_id),
         (x.d).audit_id, (x.d).target_id, (x.d).name, (x.d).slug_path, (x.d).node_type, (x.d).document_id, (x.d).node_id,
         (x.d).variant_id, (x.d).asset_id, x.publish_id, (x.d).publish_operation_id, (x.d).history_id,
         (x.d).target_user_id, (x.d).target_client_id, (x.d).target_provider_id, (x.d).summary
  from (
    select c.id, c.occurred_at, c.target_kind, c.action, c.audit_action, c.actor_user_id, c.actor_client_id,
           c.publish_id, app_private.audit_event_detail_of(c.source, c.target_kind, c.row_id) as d
    from app_private.audit_event_matches(p_actor_user_id, p_target_kind, p_action, p_target_id, p_document_id, p_publish_id, p_from, p_to) c
    left join app_public.user_profile actor on p_sort = 'actor' and actor.id = c.actor_user_id
    order by
      case when p_sort = 'actor' and not p_desc then actor.name end asc nulls last,
      case when p_sort = 'actor' and p_desc then actor.name end desc nulls last,
      case when p_sort = 'target_kind' and not p_desc then c.target_kind end asc,
      case when p_sort = 'target_kind' and p_desc then c.target_kind end desc,
      case when p_sort = 'action' and not p_desc then c.action end asc,
      case when p_sort = 'action' and p_desc then c.action end desc,
      case when p_desc then c.occurred_at end desc,
      case when not p_desc then c.occurred_at end asc,
      -- A cancel event's id is a hash; its source row keeps it beside the creation it cancels.
      case when p_desc then c.row_id end desc,
      case when not p_desc then c.row_id end asc,
      case when p_desc then c.source = 'cancel' end desc,
      case when not p_desc then c.source = 'cancel' end asc
  ) x
$$;

comment on function app_public.audit_events(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz, app_public.audit_event_sort, boolean) is 'The audit timeline, newest first unless `pSort` and `pDesc` say otherwise; ties break on the source row in the same direction, a cancelled draft''s deletion counting as later than its creation. `pTargetId` also matches the consent events of a user. Every filter is optional; `pTo` is exclusive. `auditEventsCount` counts it. Requires the `audit_read` permission (raises otherwise).';

-- Counting the ordered timeline would merge-sort every event; this skips the order.
create or replace function app_public.audit_events_count(
  p_actor_user_id text default null,
  p_target_kind app_public.audit_target_kind default null,
  p_action app_public.audit_event_action default null,
  p_target_id text default null,
  p_document_id uuid default null,
  p_publish_id uuid default null,
  p_from timestamptz default null,
  p_to timestamptz default null
) returns integer
language sql stable as $$
  select count(*)::integer
  from app_private.audit_event_matches(p_actor_user_id, p_target_kind, p_action, p_target_id, p_document_id, p_publish_id, p_from, p_to)
$$;

comment on function app_public.audit_events_count(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz) is 'How many timeline events `auditEvents` returns for the same filters. Requires the `audit_read` permission (raises otherwise).';


create or replace function app_public.search_actors(p_query text default null)
returns setof app_public.user_profile
language sql stable security definer set search_path = pg_catalog, public as $$
  select p.*
  from app_auth."user" u
  join app_public.user_profile p on p.id = u.id
  where app_private.require_permission('audit_read')
    and (p_query is null or p_query = ''
      or (app_private.search_vector(u.name) || app_private.search_vector(u.email::text)) @@ app_private.prefix_search_query(p_query))
  order by u.name, u.id;
$$;

comment on function app_public.search_actors(text) is 'People and machine clients that can appear as an audit actor, matched by the start of their name or email words; includes banned users and deleted clients. Requires the `audit_read` permission (raises otherwise).';

grant execute on function app_public.search_actors(text) to ":DB_ROLE_USER";

-- Function privileges inside a view are checked as the caller.
grant execute on function app_private.audit_event_action(app_public.audit_action) to ":DB_ROLE_USER";
grant execute on function app_private.admin_audit_target_kind(app_public.audit_action) to ":DB_ROLE_USER";
grant execute on function app_private.publish_op_event_action(app_public.publish_op_kind) to ":DB_ROLE_USER";
grant execute on function app_private.audit_log_target_kind(app_public.audit_entity_type, app_public.audit_action) to ":DB_ROLE_USER";
grant execute on function app_private.publish_tree_target_kind(app_public.publish_tree_kind) to ":DB_ROLE_USER";
grant execute on function app_private.audit_event_detail_of(text, app_public.audit_target_kind, uuid) to ":DB_ROLE_USER";
grant select on app_private.audit_event_core to ":DB_ROLE_USER";

grant execute on function app_public.audit_event_actor(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_via_client(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_page_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_symbol_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_template_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_asset_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_asset(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_variant(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_publish_detail(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_target_user(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_publish_operation(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_private.audit_event_matches(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz) to ":DB_ROLE_USER";
grant execute on function app_public.audit_events(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz, app_public.audit_event_sort, boolean) to ":DB_ROLE_USER";
grant execute on function app_public.audit_events_count(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz) to ":DB_ROLE_USER";
--! EndIncluded functions/audit-timeline.sql

grant select on app_public.audit_event to ":DB_ROLE_USER";

-- Per-arm orders for the type and action sorts, merged across the timeline's sources.
create index audit_log_action_idx
  on app_public.audit_log ((app_private.audit_event_action(action)), created_at, id);
create index audit_log_target_kind_idx
  on app_public.audit_log ((app_private.audit_log_target_kind(entity_type, action)), created_at, id);
create index publish_operation_drafted_action_idx
  on app_public.publish_operation ((app_private.publish_op_event_action(operation)), created_at, id)
  where status <> 'failed' and operation not in ('publish_content', 'unpublish') and tree <> 'collection';
create index publish_operation_drafted_kind_idx
  on app_public.publish_operation ((app_private.publish_tree_target_kind(tree)), created_at, id)
  where status <> 'failed' and operation not in ('publish_content', 'unpublish') and tree <> 'collection';
create index publish_operation_applied_action_idx
  on app_public.publish_operation ((app_private.publish_op_event_action(operation)), applied_at, id)
  where status = 'applied' and (operation in ('publish_content', 'unpublish') or tree = 'collection');
create index publish_operation_applied_kind_idx
  on app_public.publish_operation ((app_private.publish_tree_target_kind(tree)), applied_at, id)
  where status = 'applied' and (operation in ('publish_content', 'unpublish') or tree = 'collection');

--! split: 31-user-assets.sql
create type app_public.user_asset_kind as enum ('avatar');

comment on type app_public.user_asset_kind is 'What a user asset is for. `avatar` is the profile picture shown wherever the user appears.';

create type app_public.user_asset_state as enum ('pending', 'ready');

comment on type app_public.user_asset_state is '`pending` while the bytes are being uploaded, `ready` once verified and in use.';

create table app_public.user_asset (
  id           uuid primary key not null default uuidv7(),
  user_id      text not null references app_auth."user"(id) on delete cascade,
  kind         app_public.user_asset_kind not null,
  state        app_public.user_asset_state not null default 'pending',
  storage_key  text not null unique,
  content_type text not null,
  size_bytes   bigint not null,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz,

  constraint user_asset_pending_expires check ((state = 'pending') = (expires_at is not null))
);

comment on table app_public.user_asset is E'@behavior -insert -update -delete -node -query:resource:list -query:resource:connection -query:resource:single\nAn image a user uploaded for their own profile. Kept apart from the asset library, never processed, and visible to its owner only.';
comment on column app_public.user_asset.id is 'Unique identifier of the user asset, used as the upload key.';
comment on column app_public.user_asset.user_id is 'The user who owns the asset.';
comment on column app_public.user_asset.kind is 'What the asset is for.';
comment on column app_public.user_asset.state is 'Upload lifecycle state.';
comment on column app_public.user_asset.storage_key is 'Random object-storage key.';
comment on column app_public.user_asset.content_type is 'MIME type declared at upload start.';
comment on column app_public.user_asset.size_bytes is 'Byte size; declared at upload start, verified when the upload is finished.';
comment on column app_public.user_asset.created_at is 'When the upload was started.';
comment on column app_public.user_asset.expires_at is 'When an unfinished upload is swept. Null once `ready`.';

create unique index user_asset_current_idx on app_public.user_asset (user_id, kind) where state = 'ready';
create index user_asset_user_id_idx on app_public.user_asset (user_id);
create index user_asset_expires_at_idx on app_public.user_asset (expires_at) where expires_at is not null;

alter table app_public.user_asset enable row level security;

create policy user_asset_select on app_public.user_asset
  for select using (user_id = (select app_public.current_user_id()));

grant select on app_public.user_asset to ":DB_ROLE_USER";

--! Included functions/user-assets.sql
create or replace function app_private.delete_user_asset_object() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
begin
  perform graphile_worker.add_job(
    'deleteAssetObjects',
    json_build_object('keys', json_build_array(old.storage_key)),
    job_key := 'delete-user-asset-object:' || old.id,
    job_key_mode := 'replace',
    max_attempts := 10
  );
  return old;
end;
$$;

comment on function app_private.delete_user_asset_object() is 'Queues removal of the stored object once its user asset row is gone.';


create or replace function app_private.begin_user_asset_upload(
  p_kind app_public.user_asset_kind,
  p_content_type text,
  p_extension text,
  p_size_bytes bigint,
  p_ttl_seconds int
) returns app_public.user_asset as $$
declare
  v_user_id text := app_private.own_session_user_id();
  result app_public.user_asset;
begin
  delete from app_public.user_asset
  where user_id = v_user_id and kind = p_kind and state = 'pending';

  insert into app_public.user_asset (user_id, kind, storage_key, content_type, size_bytes, expires_at)
  values (
    v_user_id,
    p_kind,
    'user-assets/' || gen_random_uuid() || '.' || p_extension,
    p_content_type,
    p_size_bytes,
    now() + make_interval(secs => p_ttl_seconds)
  )
  returning * into result;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.begin_user_asset_upload(app_public.user_asset_kind, text, text, bigint, int) is 'Registers a pending user asset for the signed-in person under a random storage key, replacing an earlier unfinished upload of the same kind. Called by the upload mutation before presigning.';

grant execute on function app_private.begin_user_asset_upload(app_public.user_asset_kind, text, text, bigint, int) to ":DB_ROLE_USER";


create or replace function app_private.finish_user_asset_upload(
  p_id uuid,
  p_size_bytes bigint
) returns void as $$
declare
  v_user_id text := app_private.own_session_user_id();
  v_kind app_public.user_asset_kind;
begin
  -- Parallel finishes of one user run one after the other, so each sees the other's ready row.
  perform 1 from app_auth."user" where id = v_user_id for no key update;
  select kind into v_kind
  from app_public.user_asset
  where id = p_id and user_id = v_user_id and state = 'pending'
  for update;

  if not found then
    raise exception 'User asset % is not a pending upload of the current user', p_id
      using errcode = 'BL002';
  end if;

  delete from app_public.user_asset
  where user_id = v_user_id and kind = v_kind and state = 'ready';

  update app_public.user_asset
  set state = 'ready', size_bytes = p_size_bytes, expires_at = null
  where id = p_id;

  if v_kind = 'avatar' then
    update app_auth."user" set image = p_id::text, "updatedAt" = now() where id = v_user_id;
  end if;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.finish_user_asset_upload(uuid, bigint) is 'Makes a verified upload the current asset of its kind, replacing the previous one, and stores its id as the profile picture.';

grant execute on function app_private.finish_user_asset_upload(uuid, bigint) to ":DB_ROLE_USER";


create or replace function app_public.remove_avatar() returns boolean as $$
declare
  v_user_id text := app_private.own_session_user_id();
begin
  delete from app_public.user_asset
  where user_id = v_user_id and kind = 'avatar' and state = 'ready';

  if not found then
    return false;
  end if;

  update app_auth."user" set image = null, "updatedAt" = now() where id = v_user_id;
  return true;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.remove_avatar() is 'Deletes the profile picture of the signed-in user. Returns false when there was none.';

grant execute on function app_public.remove_avatar() to ":DB_ROLE_USER";


create or replace function app_private.avatar_storage_key(p_id uuid) returns text as $$
  select storage_key from app_public.user_asset
  where id = p_id and kind = 'avatar' and state = 'ready';
$$ language sql stable security definer set search_path = pg_catalog, public;

comment on function app_private.avatar_storage_key(uuid) is 'Storage key of a current profile picture, for the public avatar route. Null for unknown, pending or replaced ids.';

grant execute on function app_private.avatar_storage_key(uuid) to ":DB_ROLE_USER";
--! EndIncluded functions/user-assets.sql

create trigger _500_delete_user_asset_object
  after delete on app_public.user_asset
  for each row execute function app_private.delete_user_asset_object();

--! split: 32-collections.sql
create extension if not exists btree_gin;

create table app_public.collection (
  id          uuid primary key not null default uuidv7(),
  name        text not null unique,
  title_field text not null,
  publishable boolean not null,
  public_read boolean not null,
  sortable    boolean not null,
  parent_field text,
  slug_field  text,
  delete_rules jsonb not null default '[]',
  spec        jsonb not null,
  data_schema jsonb not null default '{}',
  data_schema_hash text not null generated always as (md5(data_schema::text)) stored,
  retired_at  timestamptz,
  created_at  timestamptz not null default now(),

  constraint collection_slug_field_tree check (slug_field is null or parent_field is not null)
);

comment on table app_public.collection is E'@behavior -insert -update -delete\nA collection defined in app code, as last synced through `syncContentIndexSpec`. Retired once the app stops defining it; its items stay.';
comment on column app_public.collection.name is 'The `name` from `defineCollection`; unique.';
comment on column app_public.collection.title_field is 'Top-level item field that names an item.';
comment on column app_public.collection.publishable is 'Whether items go live through the publish flow. Otherwise the draft is live.';
comment on column app_public.collection.public_read is 'Whether live items are readable with `content_read_published`.';
comment on column app_public.collection.sortable is 'Whether items keep a manual order in `orderIndex`.';
comment on column app_public.collection.delete_rules is E'@behavior -attribute:select\nReference fields whose references are removed when the referenced item is deleted, as `{field, target}` entries.';
comment on column app_public.collection.parent_field is 'Top-level reference field naming an item''s parent, which makes the collection a tree. Null for flat collections.';
comment on column app_public.collection.slug_field is 'Top-level text field holding an item''s slug path segment, e.g. `islands` in `travel/islands`. Null for collections without slug paths.';
comment on column app_public.collection.spec is E'@behavior -attribute:select\nThe synced index spec.';
comment on column app_public.collection.data_schema is E'@behavior -attribute:select\nJSON Schema the API validates item writes with.';
comment on column app_public.collection.data_schema_hash is E'@behavior -attribute:select\nVersion of the data schema, for validator caching.';
comment on column app_public.collection.retired_at is 'Set while the app no longer defines the collection; its items are read-only. Null for active collections.';

alter table app_public.collection enable row level security;

create policy collection_select on app_public.collection
  for select using (
    (select app_public.has_permission('content_read'))
    or (public_read and (select app_public.has_permission('content_read_published')))
  );

grant select on app_public.collection to ":DB_ROLE_USER";


create table app_private.index_field (
  id            integer generated always as identity primary key,
  collection_id uuid references app_public.collection(id) on delete cascade,
  document_type text,
  key           text not null,
  kind          text not null check (kind in ('text', 'number', 'boolean', 'time', 'uuid')),
  paths         jsonpath[] not null,
  multiple      boolean not null,
  is_unique     boolean not null,
  retired_at    timestamptz,
  constraint index_field_owner check (num_nonnulls(collection_id, document_type) = 1),
  constraint index_field_unique_scalar
    check (not is_unique or (kind in ('text', 'uuid') and not multiple and collection_id is not null))
);

create unique index index_field_collection_key on app_private.index_field (collection_id, key)
  where retired_at is null and collection_id is not null;
create unique index index_field_document_key on app_private.index_field (document_type, key)
  where retired_at is null and document_type is not null;

comment on table app_private.index_field is 'An indexed field of a collection or of the meta of a document type, derived from an `index` marker: its lax JSONPath locations and value kind. A changed definition retires the row and adds a new one.';


--! Included functions/order-keys.sql
create or replace function app_private.order_key_integer_length(p_key text) returns integer
language sql immutable parallel safe as $$
  select case
    when ascii(p_key) between ascii('a') and ascii('z') then ascii(p_key) - ascii('a') + 2
    when ascii(p_key) between ascii('A') and ascii('Z') then ascii('Z') - ascii(p_key) + 2
  end
$$;

comment on function app_private.order_key_integer_length(text) is 'Length of a fractional order key''s integer part, given by its head character; null for an invalid head.';


create or replace function app_private.is_order_key(p_key text) returns boolean
immutable parallel safe
begin atomic
  select p_key is null or (
    p_key ~ '^[0-9A-Za-z]+$'
    and app_private.order_key_integer_length(p_key) is not null
    and app_private.order_key_integer_length(p_key) <= length(p_key)
    and p_key <> ('A' || repeat('0', 26))
    and (length(p_key) = app_private.order_key_integer_length(p_key) or right(p_key, 1) <> '0')
  );
end;

comment on function app_private.is_order_key(text) is 'Whether `p_key` is a valid fractional-indexing order key. True for null.';


create or replace function app_private.order_key_after(p_key text) returns text
language plpgsql immutable parallel safe as $$
declare
  v_digits constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  v_head integer := ascii(p_key);
  v_integer text[];
  v_position integer;
begin
  if p_key is null then
    return 'a0';
  end if;
  if not app_private.is_order_key(p_key) then
    raise exception 'Invalid order key %', p_key using errcode = 'BL013';
  end if;
  v_integer := regexp_split_to_array(substr(p_key, 2, app_private.order_key_integer_length(p_key) - 1), '');
  for i in reverse cardinality(v_integer)..1 loop
    v_position := strpos(v_digits, v_integer[i]);
    if v_position < 62 then
      v_integer[i] := substr(v_digits, v_position + 1, 1);
      return chr(v_head) || array_to_string(v_integer, '');
    end if;
    v_integer[i] := '0';
  end loop;
  if v_head = ascii('Z') then
    return 'a0';
  end if;
  if v_head = ascii('z') then
    raise exception 'Order key % has no successor', p_key using errcode = 'BL013';
  end if;
  return chr(v_head + 1) || array_to_string(
    case when v_head + 1 > ascii('a') then v_integer || '0'::text else v_integer[:cardinality(v_integer) - 1] end,
    ''
  );
end;
$$;

comment on function app_private.order_key_after(text) is 'The order key right after `p_key`, as fractional-indexing''s `generateKeyBetween(p_key, null)` computes it; `a0` for null.';


create or replace function app_private.order_key_before(p_key text) returns text
language plpgsql immutable parallel safe as $$
declare
  v_digits constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  v_head integer := ascii(p_key);
  v_integer text;
  v_integer_digits text[];
  v_position integer;
begin
  if p_key is null then
    return 'a0';
  end if;
  if not app_private.is_order_key(p_key) then
    raise exception 'Invalid order key %', p_key using errcode = 'BL013';
  end if;
  v_integer := left(p_key, app_private.order_key_integer_length(p_key));
  if v_integer = 'A' || repeat('0', 26) then
    return v_integer || app_private.order_key_midpoint('', substr(p_key, length(v_integer) + 1));
  end if;
  if length(p_key) > length(v_integer) then
    return v_integer;
  end if;
  v_integer_digits := regexp_split_to_array(substr(v_integer, 2), '');
  for i in reverse cardinality(v_integer_digits)..1 loop
    v_position := strpos(v_digits, v_integer_digits[i]);
    if v_position > 1 then
      v_integer_digits[i] := substr(v_digits, v_position - 1, 1);
      return chr(v_head) || array_to_string(v_integer_digits, '');
    end if;
    v_integer_digits[i] := 'z';
  end loop;
  if v_head = ascii('a') then
    return 'Zz';
  end if;
  return chr(v_head - 1) || array_to_string(
    case when v_head - 1 < ascii('Z') then v_integer_digits || 'z'::text else v_integer_digits[:cardinality(v_integer_digits) - 1] end,
    ''
  );
end;
$$;

comment on function app_private.order_key_before(text) is 'The order key right before `p_key`, as fractional-indexing''s `generateKeyBetween(null, p_key)` computes it; `a0` for null.';


create or replace function app_private.order_key_midpoint(p_a text, p_b text) returns text
language plpgsql immutable parallel safe as $$
declare
  v_digits constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  v_common integer := 0;
  v_digit_a integer;
  v_digit_b integer;
begin
  if p_b is not null then
    while coalesce(nullif(substr(p_a, v_common + 1, 1), ''), '0') = substr(p_b, v_common + 1, 1) loop
      v_common := v_common + 1;
    end loop;
    if v_common > 0 then
      return left(p_b, v_common) || app_private.order_key_midpoint(substr(p_a, v_common + 1), substr(p_b, v_common + 1));
    end if;
  end if;
  v_digit_a := case when p_a = '' then 0 else strpos(v_digits, left(p_a, 1)) - 1 end;
  v_digit_b := case when p_b is null then 62 else strpos(v_digits, left(p_b, 1)) - 1 end;
  if v_digit_b - v_digit_a > 1 then
    return substr(v_digits, round((v_digit_a + v_digit_b) / 2.0)::integer + 1, 1);
  end if;
  if length(p_b) > 1 then
    return left(p_b, 1);
  end if;
  return substr(v_digits, v_digit_a + 1, 1) || app_private.order_key_midpoint(substr(p_a, 2), null);
end;
$$;

comment on function app_private.order_key_midpoint(text, text) is 'Fraction digits between the fraction parts `p_a` and `p_b` (null: no upper bound), as fractional-indexing''s `midpoint` computes them.';


create or replace function app_private.order_key_between(p_a text, p_b text) returns text
language plpgsql immutable parallel safe as $$
declare
  v_integer text := left(p_a, app_private.order_key_integer_length(p_a));
  v_next text;
begin
  if p_a is null then
    return app_private.order_key_before(p_b);
  end if;
  if p_b is null then
    return app_private.order_key_after(p_a);
  end if;
  if v_integer = left(p_b, app_private.order_key_integer_length(p_b)) then
    return v_integer || app_private.order_key_midpoint(substr(p_a, length(v_integer) + 1), substr(p_b, length(v_integer) + 1));
  end if;
  v_next := app_private.order_key_after(v_integer);
  if v_next collate "C" < p_b then
    return v_next;
  end if;
  return v_integer || app_private.order_key_midpoint(substr(p_a, length(v_integer) + 1), null);
end;
$$;

comment on function app_private.order_key_between(text, text) is 'The order key between `p_a` and a greater `p_b` (null: no bound on that side), as fractional-indexing''s `generateKeyBetween` computes it.';


create or replace function app_private.place_order_key(
  p_table regclass,
  p_scope_column text,
  p_scope uuid,
  p_key text default null,
  p_id uuid default null
) returns text
language plpgsql stable as $$
declare
  v_scope text := case when p_scope is null then format('%I is null', p_scope_column) else format('%I = $1', p_scope_column) end;
  v_held boolean;
  v_next text;
begin
  if p_key is null then
    execute format('select max(order_index collate "C") from %s where %s', p_table, v_scope)
      into v_next using p_scope;
    return app_private.order_key_after(v_next);
  end if;
  execute format(
    'select exists (select from %1$s where %2$s and order_index = $2 and id is distinct from $3),
       (select min(order_index collate "C") from %1$s where %2$s and order_index collate "C" > $2)',
    p_table, v_scope
  ) into v_held, v_next using p_scope, p_key, p_id;
  return case when v_held then app_private.order_key_between(p_key, v_next) else p_key end;
end;
$$;

comment on function app_private.place_order_key(regclass, text, uuid, text, uuid) is 'The order key of row `p_id` among the rows of `p_table` whose `p_scope_column` is `p_scope` (null matches null): `p_key`, or the key right after another row holding it; after the last row for a null key. Callers serialize placements in one scope.';
--! EndIncluded functions/order-keys.sql

create table app_public.collection_item (
  id                    uuid primary key not null default uuidv7(),
  collection_id         uuid not null references app_public.collection(id),
  revision              integer not null default 1,
  data                  jsonb not null,
  published_data        jsonb,
  order_index           text collate "C",
  published_order_index text collate "C",
  created_by            text references app_auth."user"(id) on delete set null,
  updated_by            text references app_auth."user"(id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  published_at          timestamptz,
  deleted_at            timestamptz,
  deleted_by            text references app_auth."user"(id) on delete set null,
  draft_is_live         boolean not null default false,
  path                  ltree,
  sort_path             text collate "C",
  slug_path             text,
  published_path        ltree,
  published_sort_path   text collate "C",
  published_slug_path   text,
  status app_public.document_status generated always as (
    case
      when published_data is null then 'draft'::app_public.document_status
      when deleted_at is null
        and data = published_data
        and order_index is not distinct from published_order_index
        then 'published'::app_public.document_status
      else 'changed'::app_public.document_status
    end
  ) stored,

  constraint collection_item_data_object check (jsonb_typeof(data) = 'object'),
  constraint collection_item_data_size check (pg_column_size(data) <= 1048576),
  constraint collection_item_order_key check (app_private.is_order_key(order_index)),
  constraint collection_item_slug_path_unique unique (collection_id, slug_path) deferrable initially immediate,
  constraint collection_item_published_slug_path_unique unique (collection_id, published_slug_path) deferrable initially immediate
);

comment on table app_public.collection_item is E'@behavior -insert -update -delete -query:resource:list -query:resource:connection\nOne item of a collection, with its draft and live data. Read through `collectionItemsList`.';
comment on constraint collection_item_collection_id_fkey on app_public.collection_item is E'@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on column app_public.collection_item.revision is 'Increases with every saved change; writes pass the revision they started from and fail when it moved on.';
comment on column app_public.collection_item.data is E'@behavior -attribute:select\nDraft data; live in collections without a publish flow. Read through `draftData`, which needs `content_read`.';
comment on column app_public.collection_item.published_data is E'@behavior -attribute:select\nLive data of a publishable collection. Null before the first publish, after unpublish or delete, and in collections without a publish flow. Read through `liveData`.';
comment on column app_public.collection_item.published_at is 'When the item last went live. Null while it is not live; a live item cannot be deleted permanently.';
comment on column app_public.collection_item.order_index is 'Draft fractional order key in sortable collections, compared byte-wise. Null otherwise.';
comment on column app_public.collection_item.published_order_index is 'Live order key of a publishable, sortable collection. Null otherwise.';
comment on column app_public.collection_item.draft_is_live is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nWhether the draft is the live data, as in collections without a publish flow.';
comment on column app_public.collection_item.deleted_at is 'Set when the draft is deleted. In a publishable collection the item stays live until the deletion is published.';
comment on column app_public.collection_item.deleted_by is E'@behavior -attribute:select\nWho deleted the draft. Null while not deleted. Read through `deletedByUser`.';
comment on column app_public.collection_item.path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nDraft tree position: the ids from the root down to the item. Null in flat collections and for deleted items. Read through `draftTreePath`.';
comment on column app_public.collection_item.sort_path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nDraft depth-first order key of a tree collection; each item sorts right before its descendants. Null like `path`.';
comment on column app_public.collection_item.slug_path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nDraft slug path of a tree collection with a slug field, e.g. `travel/islands`, unique per collection. Null like `path`, when the item or an ancestor has no valid slug, or when the path is taken. Read through `draftSlugPath`.';
comment on column app_public.collection_item.published_path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nLive `path` of a publishable tree collection; an item whose live parent is offline is a live root. Null while not live.';
comment on column app_public.collection_item.published_sort_path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nLive `sort_path` of a publishable tree collection. Null while not live.';
comment on column app_public.collection_item.published_slug_path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nLive slug path of a publishable tree collection. Null while not live, and for live roots with an offline live parent and their descendants.';
comment on constraint collection_item_slug_path_unique on app_public.collection_item is E'@behavior -single\nOne draft item per slug path; deferrable so a refresh can swap paths.';
comment on constraint collection_item_published_slug_path_unique on app_public.collection_item is E'@behavior -single\nOne live item per slug path; deferrable so a publish can swap paths.';
comment on column app_public.collection_item.status is 'Publish state in publishable collections: `draft` until first published, `published` while draft and live data agree, `changed` otherwise (including a pending deletion). Always `draft` without a publish flow.';

alter table app_public.collection_item alter column data set compression lz4;
alter table app_public.collection_item alter column published_data set compression lz4;

create index collection_item_collection_idx on app_public.collection_item (collection_id, id);
create index collection_item_updated_idx on app_public.collection_item (collection_id, updated_at, id);
-- Live $publishedAt pages at 1M items: 50 ms without, 0.5 ms with; publishing 20k items costs 6 % more.
-- Draft sorts stay unindexed (93 ms): an index covering id and deleted_at drew id lookups into skip scans.
create index collection_item_published_at_idx on app_public.collection_item (collection_id, published_at, id)
  where published_at is not null;
create index collection_item_order_idx on app_public.collection_item (collection_id, order_index, id)
  where order_index is not null;
create index collection_item_published_order_idx on app_public.collection_item (collection_id, published_order_index, id)
  where published_order_index is not null;
create index collection_item_tree_idx on app_public.collection_item (collection_id, sort_path, id)
  where sort_path is not null;
create index collection_item_published_tree_idx on app_public.collection_item (collection_id, published_sort_path, id)
  where published_sort_path is not null;
-- Draft $status pages of a rare status at 1M items: 31 to 137 ms without, 2 s sorted by a field; 2 to 9 ms with.
-- Importing 1,000 items costs the same. Over live rows: a deleted item reads `draft`, and the planner took the
-- trash's share for live drafts. With the id: a lookup by id drawn into the index read every item of the status.
create index collection_item_live_status_idx on app_public.collection_item
  (collection_id, (case when deleted_at is null then status end), id);
create index collection_item_created_by_idx on app_public.collection_item (created_by) where created_by is not null;
create index collection_item_updated_by_idx on app_public.collection_item (updated_by) where updated_by is not null;
create index collection_item_deleted_idx on app_public.collection_item (deleted_at) where deleted_at is not null;
create index collection_item_deleted_by_idx on app_public.collection_item (deleted_by) where deleted_by is not null;
create index collection_item_trash_idx on app_public.collection_item (collection_id, deleted_at desc, id desc) where deleted_at is not null;

-- Off the item row: each row rewrite re-inserts every lexeme into GIN.
-- 10k-item subtree rename of 5 KB items: 5 s on the row, 0.6 s here.
create table app_private.collection_item_search (
  item_id               uuid primary key references app_public.collection_item(id) on delete cascade,
  collection_id         uuid not null,
  search_text           tsvector not null default '',
  published_search_text tsvector
);

comment on table app_private.collection_item_search is 'Search vectors of an item''s searchable fields.';
comment on column app_private.collection_item_search.search_text is 'Search vector of the draft.';
comment on column app_private.collection_item_search.published_search_text is 'Search vector of the live data. Null while nothing is live.';

create index collection_item_search_idx on app_private.collection_item_search using gin (collection_id, search_text);
create index collection_item_published_search_idx on app_private.collection_item_search using gin (collection_id, published_search_text)
  where published_search_text is not null;

comment on index app_private.collection_item_search_idx is 'Collection-scoped search; btree_gin intersects the collection with the matched lexemes.';


create table app_private.collection_item_value (
  item_id      uuid not null references app_public.collection_item(id) on delete cascade,
  field_id     integer not null references app_private.index_field(id) on delete cascade,
  uniq         boolean not null default false,
  text_value   text,
  num_value    double precision,
  time_value   timestamptz,
  bool_value   boolean,
  ref_value    uuid,
  in_draft     boolean not null default false,
  in_published boolean not null default false,
  constraint collection_item_value_state check (in_draft or in_published)
) with (fillfactor = 90);

comment on table app_private.collection_item_value is 'Value index of collection items: one row per item, indexed field and value, flagged for draft, live data or both. A single-valued field without a value keeps one all-null row, so sorts reach it.';

-- One row per value serves both states: publishing flips flags, and a unique value
-- belongs to one item across draft and live data.
-- 1M redirects, 1M submissions, 50k posts: lookup 0.5 ms, keyset page 0.5-0.9 ms,
-- filter plus sort 0.7-2.2 ms, common-term search 100 ms, capped count 13 ms, save 2-3 ms, import 8.5k items/s.
create unique index collection_item_value_key on app_private.collection_item_value
  (item_id, field_id, text_value, num_value, time_value, bool_value, ref_value) nulls not distinct;
create index collection_item_value_text_idx on app_private.collection_item_value (field_id, text_value, item_id)
  where text_value is not null;
create index collection_item_value_num_idx on app_private.collection_item_value (field_id, num_value, item_id)
  where num_value is not null;
create index collection_item_value_time_idx on app_private.collection_item_value (field_id, time_value, item_id)
  where time_value is not null;
create index collection_item_value_ref_idx on app_private.collection_item_value (field_id, ref_value, item_id)
  where ref_value is not null;
create index collection_item_value_empty_idx on app_private.collection_item_value (field_id, item_id)
  where num_nulls(text_value, num_value, time_value, bool_value, ref_value) = 5;
create unique index collection_item_value_unique_text on app_private.collection_item_value (field_id, text_value)
  where uniq and text_value is not null;
create unique index collection_item_value_unique_ref on app_private.collection_item_value (field_id, ref_value)
  where uniq and ref_value is not null;

create statistics app_private.collection_item_value_text_stats (mcv, ndistinct)
  on field_id, text_value from app_private.collection_item_value;
create statistics app_private.collection_item_value_num_stats (mcv, ndistinct)
  on field_id, num_value from app_private.collection_item_value;
create statistics app_private.collection_item_value_bool_stats (mcv, ndistinct)
  on field_id, bool_value from app_private.collection_item_value;
-- Without it, empty-value filters estimate a flat 0.5% (100k items, 0.05% empty: 34 ms vs 0.2 ms).
create statistics app_private.collection_item_value_empty_stats (mcv)
  on field_id, (num_nulls(text_value, num_value, time_value, bool_value, ref_value)) from app_private.collection_item_value;

--! Included functions/collection-tree.sql
create or replace function app_private.marker_id(p_marker jsonb) returns uuid
language sql immutable as $$
  select (case when pg_input_is_valid(p_marker ->> 'id', 'uuid') then p_marker ->> 'id' end)::uuid
$$;

comment on function app_private.marker_id(jsonb) is 'The id a reference marker points at; null for anything else.';


create or replace function app_private.collection_parent_id(p_data jsonb, p_field text) returns uuid
language sql immutable as $$
  select app_private.marker_id(p_data -> p_field)
$$;

comment on function app_private.collection_parent_id(jsonb, text) is 'The id the parent reference `p_field` points at; null without one.';


create or replace function app_private.collection_parent_ref(p_collection text, p_id uuid) returns jsonb
language sql immutable as $$
  select case
    when p_id is null then 'null'::jsonb
    else jsonb_build_object('$item', true, 'collection', p_collection, 'id', p_id)
  end
$$;

comment on function app_private.collection_parent_ref(text, uuid) is 'The parent field value pointing at item `p_id` of collection `p_collection`; JSON null for a null id.';


create or replace function app_private.lock_collection_tree(p_collection_id uuid) returns void
language sql volatile as $$
  select pg_advisory_xact_lock(hashtext('app_private.collection_tree'), hashtext(p_collection_id::text))
$$;

comment on function app_private.lock_collection_tree(uuid) is 'Transaction lock serializing tree path writes, sortable placements and upserts of a collection. Take it before the item lock.';


create or replace function app_private.assert_collection_parents(p_collection_id uuid, p_ids uuid[]) returns void
language plpgsql stable as $$
declare
  v_collection app_public.collection;
  v_self uuid[];
  v_missing uuid[];
begin
  select * into v_collection from app_public.collection where id = p_collection_id;
  if v_collection.parent_field is null then
    return;
  end if;
  select
    array_agg(i.id) filter (where parent.id = i.id),
    array_agg(i.id) filter (where parent.id is distinct from i.id and (
      parent.id is null
      or i.data -> v_collection.parent_field ->> 'collection' is distinct from v_collection.name
      or not exists (
        select 1 from app_public.collection_item t
        where t.id = parent.id and t.collection_id = p_collection_id and t.deleted_at is null
      )
    ))
  into v_self, v_missing
  from app_public.collection_item i
  cross join lateral (select app_private.collection_parent_id(i.data, v_collection.parent_field) as id) parent
  where i.id = any (p_ids)
    and jsonb_typeof(i.data -> v_collection.parent_field) <> 'null';
  if v_self is not null or v_missing is not null then
    raise exception 'An item''s parent must be another item of its collection'
      using errcode = 'BL017', detail = json_build_object(
        'field', v_collection.parent_field,
        'reason', case when v_self is not null then 'self' else 'missing' end,
        'ids', coalesce(v_self, v_missing)
      )::text;
  end if;
end;
$$;

comment on function app_private.assert_collection_parents(uuid, uuid[]) is 'Raises `BL017` when an item names itself or a missing, deleted or foreign item as parent; the detail holds the field, the reason (`self` or `missing`) and the ids.';


-- At 120k items a 32-level walk takes 0.4 ms and a reparenting save 2 ms.
create or replace function app_private.assert_collection_acyclic(p_collection_id uuid, p_id uuid) returns void
language plpgsql stable set jit = off as $$
declare
  v_field text := (select parent_field from app_public.collection where id = p_collection_id);
  v_depth integer;
  v_cycle boolean;
begin
  if v_field is null then
    return;
  end if;
  with recursive up(id, depth) as (
    select app_private.collection_parent_id(data, v_field), 1
    from app_public.collection_item where id = p_id
    union all
    select app_private.collection_parent_id(i.data, v_field), up.depth + 1
    from up
    join app_public.collection_item i on i.id = up.id
    where up.id <> p_id and up.depth <= 64
  )
  select max(depth), bool_or(id = p_id) into v_depth, v_cycle from up where id is not null;
  if v_cycle or v_depth > 64 then
    raise exception 'An item cannot be placed below itself'
      using errcode = 'BL017', detail = json_build_object(
        'field', v_field,
        'reason', case when v_cycle then 'cycle' else 'depth' end,
        'ids', json_build_array(p_id)
      )::text;
  end if;
end;
$$;

comment on function app_private.assert_collection_acyclic(uuid, uuid) is 'Raises `BL017` when an item''s parents lead back to it or exceed 64 levels.';


create or replace function app_private.collection_delete_ids(p_ids uuid[]) returns uuid[]
language sql stable as $$
  with recursive sub (id, field_id) as (
    select i.id, f.id
    from app_public.collection_item i
    join app_public.collection c on c.id = i.collection_id
    left join app_private.index_field f
      on f.collection_id = c.id and f.key = c.parent_field and f.retired_at is null
      and not c.delete_rules @> jsonb_build_array(jsonb_build_object('field', c.parent_field))
    where i.id = any (p_ids)
    union
    select v.item_id, s.field_id
    from sub s
    join app_private.collection_item_value v on v.field_id = s.field_id and v.ref_value = s.id and v.in_draft
    join app_public.collection_item i on i.id = v.item_id and i.deleted_at is null
  )
  select array_agg(distinct id) from sub
$$;

comment on function app_private.collection_delete_ids(uuid[]) is 'The given items plus, unless the parent field removes its references on delete, their non-deleted descendants.';


create or replace function app_private.null_dangling_parents(p_collection_id uuid) returns void
language plpgsql volatile as $$
declare
  v_ids uuid[];
begin
  with repaired as (
    update app_public.collection_item i
    set data = jsonb_set(i.data, array[c.parent_field], 'null'),
        revision = i.revision + 1,
        updated_at = now()
    from app_public.collection c
    where c.id = p_collection_id
      and c.parent_field is not null
      and i.collection_id = c.id
      and i.deleted_at is null
      and jsonb_typeof(i.data -> c.parent_field) = 'object'
      and not exists (
        select 1 from app_public.collection_item t
        where t.id = app_private.collection_parent_id(i.data, c.parent_field)
          and t.collection_id = c.id and t.deleted_at is null
      )
    returning i.id
  )
  select array_agg(id) into v_ids from repaired;
  if v_ids is not null then
    perform app_private.index_collection_items(v_ids, false);
  end if;
end;
$$;

comment on function app_private.null_dangling_parents(uuid) is 'Makes items whose parent is missing or deleted roots, without queueing publish operations.';


-- Fixed-length, order-preserving base64 ids break order key ties. Every character sorts above
-- `/` and `.` under collate "C", so a key prefixing its sibling's (`a0`, `a0V`) lists its subtree first.
create or replace function app_private.collection_sort_segment(p_id uuid, p_order_key text, p_sortable boolean)
returns text
language sql immutable as $$
  select case when p_sortable then coalesce(p_order_key, '') || '.' else '' end
    || translate(
      rtrim(encode(uuid_send(p_id), 'base64'), '='),
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',
      '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz~'
    )
$$;

comment on function app_private.collection_sort_segment(uuid, text, boolean) is 'An item''s `sort_path` level: its order key in sortable collections, then its id in 22 order-preserving characters.';


-- Levels past 64 or sort paths past 2400 bytes restart as roots to stay under btree entry limits.
-- The walk runs apart from the slug claims, whose plans would follow its recursive row estimate,
-- and without merge joins, which sort every node per level. Full rebuilds filter by collection
-- only: on unanalyzed tables the affected-id join planned a nested loop (250 s). 100k items: 2 s.
create or replace function app_private.collection_paths(p_collection_id uuid, p_ids uuid[], p_live boolean)
returns table (id uuid, path ltree, sort_path text, slug_path text, cut boolean, taken_slug text, holder_id uuid)
language plpgsql stable set jit = off set enable_mergejoin = off as $$
declare
  v_collection app_public.collection;
  v_field_id integer;
  v_prefix text := case when p_live then 'published_' else '' end;
  v_data text := case when p_live then 'i.published_data' else 'i.data' end;
  v_walk text;
  v_affected uuid[];
  v_nodes integer;
  v_ids uuid[];
  v_paths ltree[];
  v_sorts text[];
  v_slugs text[];
  v_cuts boolean[];
  v_held text[];
begin
  select * into v_collection from app_public.collection c where c.id = p_collection_id;
  select f.id into v_field_id from app_private.index_field f
  where f.collection_id = p_collection_id and f.key = v_collection.parent_field and f.retired_at is null;
  v_walk := format($sql$
    with recursive
    affected (id) as (%1$s),
    node as materialized (
      select i.id, app_private.collection_parent_id(%2$s, $4) as parent_id,
        replace(i.id::text, '-', '_') as label,
        app_private.collection_sort_segment(i.id, i.%3$sorder_index, $5) as segment,
        %6$s as slug,
        i.%3$sslug_path as held_slug
      from app_public.collection_item i
      where %7$s and i.collection_id = $3 and %4$s
    ),
    top as (
      select n.id, n.label, n.segment, n.slug,
        case
          when n.parent_id is null then 'root'
          when p.id is null or p.%3$spath is null then 'orphan'
          when nlevel(p.%3$spath) >= 64 or length(p.%3$ssort_path) + length(n.segment) >= 2400 then 'cut'
          else 'child'
        end as kind,
        p.%3$spath as parent_path, p.%3$ssort_path as parent_sort, p.%3$sslug_path as parent_slug
      from node n
      left join app_public.collection_item p
        on p.id = n.parent_id and p.collection_id = $3 and %5$s
      where n.parent_id is null or not exists (select 1 from node m where m.id = n.parent_id)
    ),
    walk (id, path, sort_path, slug_path, cut) as (
      select t.id,
        case when t.kind = 'child' then t.parent_path || t.label::ltree else t.label::ltree end,
        case when t.kind = 'child' then t.parent_sort || '/' || t.segment else t.segment end,
        case when t.kind = 'root' then t.slug when t.kind = 'child' then t.parent_slug || '/' || t.slug end,
        t.kind = 'cut'
      from top t
      union all
      select n.id,
        case when d.deep then n.label::ltree else w.path || n.label::ltree end,
        case when d.deep then n.segment else w.sort_path || '/' || n.segment end,
        case when not d.deep then w.slug_path || '/' || n.slug end,
        d.deep
      from walk w
      join node n on n.parent_id = w.id
      cross join lateral (
        select nlevel(w.path) >= 64 or length(w.sort_path) + length(n.segment) >= 2400 as deep
      ) d
    )
  $sql$,
    case
      when p_ids is null or v_field_id is null then
        'select i.id from app_public.collection_item i where i.collection_id = $3'
      else format(
        'select x from unnest($1::uuid[]) x
         union
         select v.item_id from affected a
         join app_private.collection_item_value v
           on v.field_id = $2 and v.ref_value = a.id and v.%s',
        case when p_live then 'in_published' else 'in_draft' end
      )
    end,
    v_data,
    v_prefix,
    case when p_live then 'i.published_data is not null' else 'i.deleted_at is null' end,
    case when p_live then 'p.published_data is not null' else 'p.deleted_at is null' end,
    format(
      'case when $6::text is not null and %1$s ->> $6 ~ ''^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'' then %1$s ->> $6 end',
      v_data
    ),
    case when p_ids is null then 'true' else 'i.id in (select a.id from affected a)' end
  );
  execute v_walk || $sql$
    select (select array_agg(a.id) from affected a), (select count(*)::integer from node),
      array_agg(w.id), array_agg(w.path), array_agg(w.sort_path), array_agg(w.slug_path),
      array_agg(w.cut), array_agg(n.held_slug)
    from walk w join node n on n.id = w.id
  $sql$
  into v_affected, v_nodes, v_ids, v_paths, v_sorts, v_slugs, v_cuts, v_held
  using p_ids, v_field_id, p_collection_id, v_collection.parent_field, v_collection.sortable, v_collection.slug_field;

  if coalesce(cardinality(v_ids), 0) < v_nodes then
    execute v_walk || $sql$,
      unreached as (
        select n.* from node n where not exists (select 1 from walk w where w.id = n.id)
      ),
      up (start, id, depth) as (
        select u.id, u.parent_id, 1 from unreached u
        union all
        select up.start, u.parent_id, up.depth + 1
        from up join unreached u on u.id = up.id
        where up.id <> up.start and up.depth < 64
      ),
      cycle_root as (
        select distinct up.start as id from up where up.id = up.start
      ),
      rewalk (id, path, sort_path, slug_path, cut) as (
        select u.id, u.label::ltree, u.segment, null::text, false
        from unreached u where exists (select 1 from cycle_root c where c.id = u.id)
        union all
        select n.id, w.path || n.label::ltree, w.sort_path || '/' || n.segment, null::text, false
        from rewalk w
        join unreached n on n.parent_id = w.id
        where nlevel(w.path) < 64 and not exists (select 1 from cycle_root c where c.id = n.id)
      ),
      placed as (
        select * from walk
        union all
        select * from rewalk
        union all
        select u.id, u.label::ltree, u.segment, null::text, false
        from unreached u where not exists (select 1 from rewalk r where r.id = u.id)
      )
      select array_agg(p.id), array_agg(p.path), array_agg(p.sort_path), array_agg(p.slug_path),
        array_agg(p.cut), array_agg(n.held_slug)
      from placed p join node n on n.id = p.id
    $sql$
    into v_ids, v_paths, v_sorts, v_slugs, v_cuts, v_held
    using p_ids, v_field_id, p_collection_id, v_collection.parent_field, v_collection.sortable, v_collection.slug_field;
  end if;

  return query execute format($sql$
    with
    claimed as (
      select p.*, case when length(p.slug_path) <= 2000 then p.slug_path end as wanted
      from unnest($1::uuid[], $2::ltree[], $3::text[], $4::text[], $5::boolean[], $6::text[])
        as p(id, path, sort_path, slug_path, cut, held_slug)
    ),
    outside as (
      select o.id, o.%1$sslug_path as slug_path
      from app_public.collection_item o
      where o.collection_id = $8
        and o.%1$sslug_path in (select c.wanted from claimed c where c.wanted is not null)
        and not exists (select 1 from unnest($7::uuid[]) a(id) where a.id = o.id)
    ),
    ranked as (
      select c.*, o.id as outside_holder,
        row_number() over claim_order as claim,
        first_value(c.id) over claim_order as winner
      from claimed c
      left join outside o on o.slug_path = c.wanted
      window claim_order as (
        partition by c.wanted
        order by (c.held_slug is not distinct from c.wanted) desc, c.id
      )
    ),
    loser as (
      select r.id, r.sort_path, r.wanted, coalesce(r.outside_holder, r.winner) as holder
      from ranked r
      where r.wanted is not null and (r.outside_holder is not null or r.claim > 1)
    )
    select a.id, r.path, r.sort_path,
      case when not exists (
        select 1 from loser l
        where r.sort_path collate "C" >= l.sort_path
          and r.sort_path collate "C" < l.sort_path || '0'
      ) then r.wanted end,
      coalesce(r.cut or (r.slug_path is not null and r.wanted is null), false),
      l.wanted, l.holder
    from unnest($7::uuid[]) a(id)
    left join ranked r on r.id = a.id
    left join loser l on l.id = a.id
  $sql$, v_prefix)
  using v_ids, v_paths, v_sorts, v_slugs, v_cuts, v_held, v_affected, p_collection_id;
end;
$$;

comment on function app_private.collection_paths(uuid, uuid[], boolean) is 'Draft or, with `p_live`, live paths of the given items and their descendants (all items for null `p_ids`); missing or offline parents and parentless cycles make roots. `cut` marks restarts at depth 64; `taken_slug` a slug path `holder_id` holds.';


-- 100k items: leaf save +2 ms over a flat collection; moving or renaming a 10k-item subtree 0.3 s.
create or replace function app_private.refresh_collection_paths(
  p_collection_id uuid,
  p_ids uuid[],
  p_live boolean,
  p_strict boolean default false
) returns uuid[]
language plpgsql volatile set jit = off as $$
declare
  v_moved uuid[];
  v_collection app_public.collection;
  v_ids uuid[];
  v_paths ltree[];
  v_sorts text[];
  v_slugs text[];
  v_cut uuid[];
  v_taken jsonb;
begin
  select * into v_collection from app_public.collection where id = p_collection_id;
  if v_collection.parent_field is null or (p_live and not v_collection.publishable) then
    execute format(
      'update app_public.collection_item
       set %1$spath = null, %1$ssort_path = null, %1$sslug_path = null
       where collection_id = $1 and ($2::uuid[] is null or id = any ($2)) and %1$ssort_path is not null',
      case when p_live then 'published_' else '' end
    ) using p_collection_id, p_ids;
    return null;
  end if;

  select array_agg(p.id order by p.id), array_agg(p.path order by p.id),
    array_agg(p.sort_path order by p.id), array_agg(p.slug_path order by p.id),
    array_agg(p.id) filter (where p.cut and p.taken_slug is null),
    jsonb_agg(
      app_private.value_conflict(p.id, v_collection.slug_field, p.taken_slug, false, p.holder_id)
      order by p.id
    ) filter (where p.taken_slug is not null and p.id = any (p_ids))
  into v_ids, v_paths, v_sorts, v_slugs, v_cut, v_taken
  from app_private.collection_paths(p_collection_id, p_ids, p_live) p;
  if v_ids is null then
    return null;
  end if;
  if p_strict and not p_live and v_cut is not null then
    raise exception 'Items of a tree can sit at most 64 levels deep'
      using errcode = 'BL017', detail = json_build_object(
        'field', v_collection.parent_field, 'reason', 'depth', 'ids', v_cut
      )::text;
  end if;
  if p_strict and v_taken is not null then
    raise exception 'Another item already uses this slug path' using errcode = 'BL015', detail = v_taken::text;
  end if;

  if p_live then
    with moved as (
      update app_public.collection_item i
      set published_path = n.path, published_sort_path = n.sort_path, published_slug_path = n.slug_path
      from unnest(v_ids, v_paths, v_sorts, v_slugs) as n(id, path, sort_path, slug_path)
      where i.id = n.id
        and (i.published_path, i.published_sort_path, i.published_slug_path)
          is distinct from (n.path, n.sort_path, n.slug_path)
      returning i.id, old.published_path as old_path
    ),
    named as (
      select array_agg(replace(x::text, '-', '_')) as labels
      from (select unnest(p_ids) union select m.id from moved m) t(x)
    )
    select array_agg(m.id order by m.id) into v_moved
    from moved m, named n
    where m.id <> all (p_ids)
      and not coalesce(
        (string_to_array(m.old_path::text, '.'))[:nlevel(m.old_path) - 1] && n.labels,
        false
      );
  else
    update app_public.collection_item i
    set path = n.path, sort_path = n.sort_path, slug_path = n.slug_path
    from unnest(v_ids, v_paths, v_sorts, v_slugs) as n(id, path, sort_path, slug_path)
    where i.id = n.id
      and (i.path, i.sort_path, i.slug_path) is distinct from (n.path, n.sort_path, n.slug_path);
  end if;
  return v_moved;
end;
$$;

comment on function app_private.refresh_collection_paths(uuid, uuid[], boolean, boolean) is 'Stores the paths from `collection_paths`, writing only changed rows. With `p_strict` a taken slug path raises `BL015` and a draft deeper than 64 levels raises `BL017`; live paths cut there. Clears paths of collections that are no tree. Returns the live items whose path changed while no item above them was among `p_ids` or changed too.';
--! EndIncluded functions/collection-tree.sql

--! Included functions/collection-delete-rules.sql
create or replace function app_private.is_item_ref_to(p_value jsonb, p_ids uuid[], p_collection text) returns boolean
language sql immutable as $$
  select coalesce(
    jsonb_typeof(p_value) = 'object'
      and p_value -> '$item' = 'true'
      and p_value ->> 'collection' = p_collection
      and app_private.marker_id(p_value) = any (p_ids),
    false
  )
$$;

comment on function app_private.is_item_ref_to(jsonb, uuid[], text) is 'Whether a value is a reference marker to one of the items `p_ids` of `p_collection`, ids compared as uuids.';


create or replace function app_private.without_item_refs(p_data jsonb, p_fields text[], p_ids uuid[], p_collection text) returns jsonb
language plpgsql immutable as $$
declare
  v_field text;
  v_value jsonb;
begin
  foreach v_field in array p_fields loop
    v_value := p_data -> v_field;
    if jsonb_typeof(v_value) = 'array' then
      p_data := jsonb_set(p_data, array[v_field], coalesce(
        (select jsonb_agg(entry order by n)
         from jsonb_array_elements(v_value) with ordinality as list(entry, n)
         where not app_private.is_item_ref_to(entry, p_ids, p_collection)),
        '[]'
      ));
    elsif app_private.is_item_ref_to(v_value, p_ids, p_collection) then
      p_data := jsonb_set(p_data, array[v_field], 'null');
    end if;
  end loop;
  return p_data;
end;
$$;

comment on function app_private.without_item_refs(jsonb, text[], uuid[], text) is 'Item data without references to items `p_ids` of `p_collection` in fields `p_fields`: single references become null, list entries are dropped.';


create or replace function app_private.is_delete_rule_target(p_collection_name text) returns boolean
language sql stable as $$
  select exists (
    select 1 from app_public.collection
    where retired_at is null
      and delete_rules @> jsonb_build_array(jsonb_build_object('target', p_collection_name))
  )
$$;

comment on function app_private.is_delete_rule_target(text) is 'Whether a delete rule of an active collection targets collection `p_collection_name`.';


-- The cap bounds the transaction: 1k publishable referrers 94 ms, 10k 0.9 s (mostly reindex and publish queueing).
create or replace function app_private.apply_delete_rules(p_collection_id uuid, p_ids uuid[]) returns void
language plpgsql volatile set jit = off as $$
declare
  v_rule jsonb := jsonb_build_array(jsonb_build_object(
    'target', (select name from app_public.collection where id = p_collection_id)
  ));
  v_target text := v_rule -> 0 ->> 'target';
  v_referrers uuid[];
  v_changed uuid[];
  v_group record;
begin
  if not app_private.is_delete_rule_target(v_target) then
    return;
  end if;

  select array_agg(distinct i.id order by i.id) into v_referrers
  from app_public.content_ref ref
  join app_public.collection_item i on i.id = ref.source_item_id and i.deleted_at is null
  join app_public.collection c on c.id = i.collection_id and c.retired_at is null and c.delete_rules @> v_rule
  where ref.item_id = any (p_ids) and ref.in_draft;
  if v_referrers is null then
    return;
  end if;
  if cardinality(v_referrers) > 10000 then
    raise exception 'Too many items reference the deleted items to remove their references at once'
      using errcode = 'BL019', detail = json_build_object('count', cardinality(v_referrers))::text;
  end if;
  perform 1 from app_public.collection_item where id = any (v_referrers) order by id for no key update;

  with targets as (
    select ref.source_item_id as id, array_agg(ref.item_id) as ids
    from app_public.content_ref ref
    where ref.item_id = any (p_ids) and ref.in_draft and ref.source_item_id = any (v_referrers)
    group by ref.source_item_id
  ),
  rewritten as (
    select i.id, app_private.without_item_refs(i.data, rules.fields, t.ids, v_target) as data
    from targets t
    join app_public.collection_item i on i.id = t.id and i.deleted_at is null
    cross join lateral (
      select array_agg(rule ->> 'field') as fields
      from app_public.collection c, jsonb_array_elements(c.delete_rules) rule
      where c.id = i.collection_id and c.retired_at is null and rule ->> 'target' = v_target
    ) rules
    where rules.fields is not null
  ),
  updated as (
    update app_public.collection_item i
    set data = w.data,
        revision = i.revision + 1,
        updated_at = now(),
        updated_by = app_public.current_user_id()
    from rewritten w
    where i.id = w.id and i.data <> w.data
    returning i.id
  )
  select array_agg(id) into v_changed from updated;
  if v_changed is null then
    return;
  end if;

  perform app_private.index_collection_items(v_changed, false);
  for v_group in
    select i.collection_id, array_agg(i.id) as ids, exists (
      select 1 from app_public.publish_operation po
      join app_public.publish p on p.id = po.publish_id and p.status = 'draft'
      where po.tree = 'collection' and po.target_id = i.id
        and po.status = 'pending' and po.operation = 'unpublish'
    ) as unpublishing
    from app_public.collection_item i
    where i.id = any (v_changed)
    group by i.collection_id, unpublishing
  loop
    if v_group.collection_id = p_collection_id then
      perform app_private.refresh_collection_paths(p_collection_id, v_group.ids, false);
    end if;
    perform app_private.collection_items_written(v_group.collection_id, v_group.ids, p_unpublish => v_group.unpublishing);
  end loop;
end;
$$;

comment on function app_private.apply_delete_rules(uuid, uuid[]) is 'Removes references to the deleted items `p_ids` from the rule fields of referring drafts and queues their publish; a pending unpublish stays. Raises `BL019` for more than 10,000 referring items.';


create or replace function app_private.without_gone_rule_refs(p_rules jsonb, p_data jsonb) returns jsonb
language plpgsql stable as $$
declare
  v_rule record;
  v_gone uuid[];
begin
  for v_rule in
    select rule ->> 'field' as field, rule ->> 'target' as target
    from jsonb_array_elements(p_rules) rule
  loop
    select array_agg(app_private.marker_id(entry)) into v_gone
    from jsonb_path_query(p_data -> v_rule.field, 'lax $[*]') entry
    where entry ->> 'collection' = v_rule.target
      and app_private.marker_id(entry) is not null
      and not exists (
        select 1 from app_public.collection_item t
        where t.id = app_private.marker_id(entry) and t.deleted_at is null
      );
    if v_gone is not null then
      p_data := app_private.without_item_refs(p_data, array[v_rule.field], v_gone, v_rule.target);
    end if;
  end loop;
  return p_data;
end;
$$;

comment on function app_private.without_gone_rule_refs(jsonb, jsonb) is 'Item data without references to deleted or missing items in the fields of the collection''s delete rules `p_rules`.';
--! EndIncluded functions/collection-delete-rules.sql

--! Included functions/content-filter.sql
create or replace function app_private.assert_content_read(p_live boolean) returns void
language plpgsql stable as $$
begin
  if p_live and not app_public.has_permission('content_read') then
    perform app_private.assert_permission('content_read_published');
  else
    perform app_private.assert_permission('content_read');
  end if;
end;
$$;

comment on function app_private.assert_content_read(boolean) is 'Checks `content_read`, or `content_read_published` for reads of live content.';


create or replace function app_private.page_limit(p_first integer) returns integer
language sql immutable as $$
  select least(greatest(coalesce(p_first, 50), 1), 500)
$$;

comment on function app_private.page_limit(integer) is 'How many items a page reads: `p_first` within 1 to 500, 50 without.';


create or replace function app_private.capped_count(p_from text, p_cap integer) returns integer
language plpgsql stable as $$
declare
  v_count integer;
begin
  execute format('select count(*) from (select 1%s limit %s) as matches', p_from,
    least(greatest(coalesce(p_cap, 10000), 1), 100000) + 1) into v_count;
  return v_count;
end;
$$;

comment on function app_private.capped_count(text, integer) is 'How many rows the FROM clause `p_from` yields, counting up to `p_cap` (10,000 by default, at most 100,000) + 1.';


create or replace function app_private.page_offset(p_after uuid, p_offset integer) returns integer
language plpgsql immutable as $$
begin
  if p_offset is null then
    return 0;
  end if;
  if p_after is not null then
    raise exception 'Pass either after or offset' using errcode = 'BL013';
  end if;
  if p_offset not between 0 and 10000 then
    raise exception 'An offset is between 0 and 10,000' using errcode = 'BL013';
  end if;
  return p_offset;
end;
$$;

comment on function app_private.page_offset(uuid, integer) is 'How many items a page skips: 0 without `p_offset`; raises `BL013` outside 0 to 10,000 or together with a cursor.';


-- Casts apply to the guarded value: inlined with constants, a cast inside the guard would run at plan time.
create or replace function app_private.typed_index_value(
  p_kind text,
  p_value jsonb,
  out text_value text,
  out num_value double precision,
  out time_value timestamptz,
  out bool_value boolean,
  out ref_value uuid
)
language sql stable parallel safe as $$
  select
    case when p_kind = 'text' and json_type = 'string' then left(raw, 512) end,
    (case when p_kind = 'number' and json_type = 'number' and pg_input_is_valid(raw, 'double precision')
      then raw end)::double precision,
    (case when p_kind = 'time' and json_type = 'string' and pg_input_is_valid(time_raw, 'timestamptz')
      then time_raw end)::timestamptz,
    case when p_kind = 'boolean' and json_type = 'boolean' then raw::boolean end,
    (case when p_kind = 'uuid' and json_type = 'string' and pg_input_is_valid(raw, 'uuid') then raw end)::uuid
  from (
    select jsonb_typeof(p_value) as json_type, p_value #>> '{}' as raw,
      case when p_value #>> '{}' ~ '^\d{4}-\d{2}-\d{2}$' then (p_value #>> '{}') || 'T00:00:00Z'
        else p_value #>> '{}' end as time_raw
  ) as value
$$;

comment on function app_private.typed_index_value(text, jsonb) is 'A JSON value typed for an index kind''s value column; all null when it does not fit. Text is cut to 512 characters, a plain date read as midnight UTC.';


create or replace function app_private.index_value_column(p_kind text) returns text
language sql immutable parallel safe as $$
  select case p_kind
    when 'text' then 'text_value'
    when 'number' then 'num_value'
    when 'time' then 'time_value'
    when 'boolean' then 'bool_value'
    when 'uuid' then 'ref_value'
  end
$$;

comment on function app_private.index_value_column(text) is 'Value column of an index kind.';


create or replace function app_private.empty_index_row_sql(p_alias text) returns text
language sql immutable parallel safe as $$
  select format('num_nulls(%1$I.text_value, %1$I.num_value, %1$I.time_value, %1$I.bool_value, %1$I.ref_value) = 5', p_alias)
$$;

comment on function app_private.empty_index_row_sql(text) is 'SQL testing that value row `p_alias` is an empty row, worded like the partial indexes on empty rows.';


create or replace function app_private.filter_value_literal(p_key text, p_kind text, p_value jsonb) returns text
language plpgsql stable as $$
declare
  v_value text;
begin
  if p_kind = 'path' then
    v_value := case when jsonb_typeof(p_value) = 'string' then trim(both '/' from p_value #>> '{}') end;
  else
    select coalesce(typed.text_value, typed.num_value::text, typed.time_value::text, typed.bool_value::text, typed.ref_value::text)
    into v_value
    from app_private.typed_index_value(p_kind, p_value) as typed;
  end if;
  if v_value is null then
    raise exception 'Value % does not fit field %', p_value, p_key using errcode = 'BL013';
  end if;
  return quote_literal(v_value);
end;
$$;

comment on function app_private.filter_value_literal(text, text, jsonb) is 'A JSON filter value as a SQL literal for its kind''s value column, or a whole slug path without slashes around it for kind `path`; raises `BL013` when it does not fit.';


create or replace function app_private.filter_value_literals(p_key text, p_kind text, p_op text, p_values jsonb) returns text[]
language plpgsql stable as $$
begin
  if jsonb_typeof(p_values) <> 'array' or jsonb_array_length(p_values) not between 1 and 500 then
    raise exception 'Condition % of field % takes 1 to 500 values', p_op, p_key using errcode = 'BL013';
  end if;
  return array(
    select app_private.filter_value_literal(p_key, p_kind, element)
    from jsonb_array_elements(p_values) as element
  );
end;
$$;

comment on function app_private.filter_value_literals(text, text, text, jsonb) is 'The values of an `in`, `notIn` or `all` condition as SQL literals; raises `BL013` unless it lists 1 to 500 fitting values.';


create or replace function app_private.filter_tests(p_key text, p_kind text, p_condition jsonb, p_column text)
returns table (op text, test text)
language plpgsql stable as $$
declare
  v_condition jsonb := case jsonb_typeof(p_condition)
    when 'object' then p_condition
    when 'null' then '{"exists": false}'
    else jsonb_build_object('eq', p_condition)
  end;
  v_op text;
  v_operand jsonb;
begin
  for v_op, v_operand in select e.key, e.value from jsonb_each(v_condition) as e loop
    if v_op in ('eq', 'ne', 'gt', 'gte', 'lt', 'lte') and (v_op in ('eq', 'ne') or p_kind <> 'boolean') then
      return query select case when v_op = 'ne' then 'none' else 'some' end, format('%s %s %s', p_column,
        case v_op when 'gt' then '>' when 'gte' then '>=' when 'lt' then '<' when 'lte' then '<=' else '=' end,
        app_private.filter_value_literal(p_key, p_kind, v_operand));
    elsif v_op in ('in', 'notIn') then
      return query select case when v_op = 'in' then 'some' else 'none' end, format('%s in (%s)', p_column,
        array_to_string(app_private.filter_value_literals(p_key, p_kind, v_op, v_operand), ', '));
    elsif v_op = 'exists' and jsonb_typeof(v_operand) = 'boolean' then
      return query select case when v_operand = 'true' then 'exists' else 'empty' end, null::text;
    elsif v_op = 'all' then
      return query select 'all', format('%s = %s', p_column, literal)
        from unnest(app_private.filter_value_literals(p_key, p_kind, v_op, v_operand)) as literal;
    else
      raise exception 'Condition % does not apply to field %', v_op, p_key using errcode = 'BL013';
    end if;
  end loop;
end;
$$;

comment on function app_private.filter_tests(text, text, jsonb, text) is 'The tests of one filter condition on `p_column`: `some` for `eq`, `in` and ranges (the same value), `none` for `ne` and `notIn` (no value), `all` per value of `all`, `exists` and `empty`; a plain value means `eq`, `null` means `exists: false`. Raises `BL013` for unknown or misfit conditions.';


create or replace function app_private.filter_condition_sql(
  p_key text,
  p_kind text,
  p_condition jsonb,
  p_column text,
  p_empty text default null,
  p_positive text default null
) returns text
language plpgsql stable as $$
declare
  v_tests text[] := array_remove(array[p_positive], null);
  v_test record;
begin
  for v_test in select * from app_private.filter_tests(p_key, p_kind, p_condition, p_column) loop
    if v_test.op in ('exists', 'empty') and p_empty is null then
      raise exception 'Field % always has a value', p_key using errcode = 'BL013';
    end if;
    if v_test.op = 'all' then
      raise exception 'Condition all applies to list fields, not %', p_key using errcode = 'BL013';
    end if;
    v_tests := v_tests || case v_test.op
      when 'some' then v_test.test
      when 'none' then format('(%s) is not true', v_test.test)
      when 'exists' then format('not (%s)', p_empty)
      else p_empty
    end;
  end loop;
  if cardinality(v_tests) = 0 then
    raise exception 'Empty condition for field %', p_key using errcode = 'BL013';
  end if;
  return array_to_string(v_tests, ' and ');
end;
$$;

comment on function app_private.filter_condition_sql(text, text, jsonb, text, text, text) is 'SQL for one condition on a column holding at most one value: `ne` and `notIn` also match a missing value, `exists` and `null` test `p_empty` (BL013 without it, as the value is always there), `p_positive` adds a test on the same value.';


create or replace function app_private.filter_list_tests(
  p_key text,
  p_kind text,
  p_condition jsonb,
  p_column text,
  p_positive text default null
) returns table (negated boolean, test text)
language plpgsql stable as $$
declare
  v_some text[] := array_remove(array[p_positive], null);
  v_test record;
  v_rows integer := 0;
begin
  if jsonb_typeof(p_condition) = 'null' then
    raise exception 'List field % takes exists: false instead of null', p_key using errcode = 'BL013';
  end if;
  for v_test in select * from app_private.filter_tests(p_key, p_kind, p_condition, p_column) loop
    if v_test.op = 'some' then
      v_some := v_some || v_test.test;
    else
      negated := v_test.op in ('none', 'empty');
      test := coalesce(v_test.test, 'true');
      v_rows := v_rows + 1;
      return next;
    end if;
  end loop;
  if cardinality(v_some) > 0 then
    negated := false;
    test := array_to_string(v_some, ' and ');
    return next;
  elsif v_rows = 0 then
    raise exception 'Empty condition for field %', p_key using errcode = 'BL013';
  end if;
end;
$$;

comment on function app_private.filter_list_tests(text, text, jsonb, text, text) is 'Row tests of one condition on a list field, each meaning that some value row passes it or, when `negated`, that none does; together they all hold. Raises `BL013` for an empty condition.';


create or replace function app_private.filter_parts(p_filter jsonb)
returns table (branch integer, key text, condition jsonb)
language plpgsql stable as $$
declare
  v_object jsonb;
  v_index integer;
  v_key text;
  v_value jsonb;
  v_count integer := 0;
begin
  if p_filter is null then
    return;
  end if;
  for v_object, v_index in
    select p_filter, 0
    union all
    select b.value, b.n::integer
    from jsonb_array_elements(case when jsonb_typeof(p_filter -> '$or') = 'array' then p_filter -> '$or' end)
      with ordinality as b(value, n)
    union all
    select p_filter -> '$not', -1 where jsonb_typeof(p_filter) = 'object' and p_filter ? '$not'
  loop
    if jsonb_typeof(v_object) is distinct from 'object' or v_object = '{}'
       or (select count(*) from jsonb_object_keys(v_object)) > 8 then
      raise exception 'A filter is an object of 1 to 8 conditions' using errcode = 'BL013';
    end if;
    if v_index <> 0 and v_object ?| array['$or', '$not'] then
      raise exception '$or and $not take conditions, not further $or or $not' using errcode = 'BL013';
    end if;
    for v_key, v_value in select e.key, e.value from jsonb_each(v_object) as e loop
      continue when v_index = 0 and v_key in ('$or', '$not');
      v_count := v_count + 1;
      branch := v_index;
      key := v_key;
      condition := v_value;
      return next;
    end loop;
  end loop;
  if p_filter ? '$or' and (jsonb_typeof(p_filter -> '$or') <> 'array' or jsonb_array_length(p_filter -> '$or') not between 2 and 8) then
    raise exception '$or takes 2 to 8 filter objects' using errcode = 'BL013';
  end if;
  if v_count > 16 then
    raise exception 'A filter combines at most 16 conditions' using errcode = 'BL013';
  end if;
end;
$$;

comment on function app_private.filter_parts(jsonb) is 'The conditions of a filter by branch: 0 at the top level, 1 to 8 per `$or` object and -1 inside `$not`. Raises `BL013` unless every object holds 1 to 8 conditions, `$or` 2 to 8 objects, nothing nests deeper and at most 16 conditions are combined.';


create or replace function app_private.filter_where_sql(p_branches integer[], p_tests text[]) returns text
language sql immutable as $$
  select nullif(concat_ws(' and ',
    string_agg(g.tests, ' and ') filter (where g.branch = 0),
    '(' || string_agg(g.tests, ' or ' order by g.branch) filter (where g.branch > 0) || ')',
    string_agg(g.tests, ' and ') filter (where g.branch < 0) || ' is not true'
  ), '')
  from (
    select x.branch, '(' || string_agg(x.test, ' and ' order by x.n) || ')' as tests
    from unnest(p_branches, p_tests) with ordinality as x(branch, test, n)
    group by x.branch
  ) as g
$$;

comment on function app_private.filter_where_sql(integer[], text[]) is 'Combines the tests of `filter_parts` branches: the top-level tests all hold, one `$or` object holds, the `$not` tests do not all hold; null without tests.';


create or replace function app_private.refuse_read(p_raised text, p_problems text[]) returns void
language plpgsql as $$
begin
  raise exception '%', (
    select string_agg(problem, '; ' order by n)
    from (
      select p.problem, min(p.n) as n
      from unnest(case when p_raised = any (p_problems) then p_problems else p_raised || p_problems end)
        with ordinality as p(problem, n)
      group by p.problem
    ) as distinct_problems
  ) using errcode = 'BL013';
end;
$$;

comment on function app_private.refuse_read(text, text[]) is 'Refuses a read with `BL013`: every distinct problem of `p_problems` in order, after `p_raised` when they miss the one raised first, joined by `; `.';


create or replace function app_private.sort_path_range_sql(p_column text, p_sort_path text) returns text
language sql immutable as $$
  select format('%1$s >= %2$s and %1$s < %2$s || ''0''', p_column, p_sort_path)
$$;

comment on function app_private.sort_path_range_sql(text, text) is 'SQL selecting the rows whose sort path `p_column` lies at or below sort path `p_sort_path`; both are SQL expressions.';


create or replace function app_private.value_row_sql(
  p_field app_private.index_field,
  p_live boolean,
  p_alias text
) returns text
language sql immutable as $$
  select format('%1$I.field_id = %2$s and %1$I.%3$I', p_alias, p_field.id, case when p_live then 'in_published' else 'in_draft' end)
$$;

comment on function app_private.value_row_sql(app_private.index_field, boolean, text) is 'SQL selecting the draft or, with `p_live`, live value rows `p_alias` of `p_field`.';


-- Single-valued fields join so the planner can drive the scan from the value index.
create or replace function app_private.value_sql(
  p_table text,
  p_owner text,
  p_field app_private.index_field,
  p_live boolean,
  p_alias text,
  p_test text,
  p_negated boolean default false,
  out o_join text,
  out o_condition text
)
language sql immutable as $$
  select
    case when v.joins then format(
      ' join %4$s %1$I on %1$I.%5$s and %2$s and %3$s', p_alias, v.rows, p_test, p_table, p_owner) end,
    case when not v.joins then format(
      '%6$s (select 1 from %4$s %1$I where %1$I.%5$s and %2$s and %3$s)',
      p_alias, v.rows, p_test, p_table, p_owner, case when p_negated then 'not exists' else 'exists' end) end
  from (
    select app_private.value_row_sql(p_field, p_live, p_alias) as rows,
      not p_negated and not p_field.multiple as joins
  ) v
$$;

comment on function app_private.value_sql(text, text, app_private.index_field, boolean, text, text, boolean) is 'Join or `[not] exists` condition testing the draft or live rows `p_alias` of `p_field` in value table `p_table`, whose owner matches `p_owner` (e.g. `item_id = i.id`), with `p_test`; single-valued fields join unless `p_negated`. The other output is null.';
--! EndIncluded functions/content-filter.sql

--! Included functions/collection-index.sql
create or replace function app_private.collection_search_vector(p_collection_id uuid, p_data jsonb) returns tsvector
language sql stable parallel safe set jit = off as $$
  select app_private.leaves_search_vector(array(
    select leaf
    from app_public.collection c
    join app_private.search_spec s on s.owner_kind = 'collection' and s.owner_name = c.name
    cross join lateral app_private.search_leaves(p_data, s.entries) as leaf
    where c.id = p_collection_id
  ))
$$;

comment on function app_private.collection_search_vector(uuid, jsonb) is 'Search vector of item data by its collection''s search spec.';


create or replace function app_private.tg__collection_item_search_insert() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.lock_index_spec(p_shared => true);
  insert into app_private.collection_item_search (item_id, collection_id, search_text)
  select n.id, n.collection_id, app_private.collection_search_vector(n.collection_id, n.data)
  from inserted n;
  return null;
end;
$$;

comment on function app_private.tg__collection_item_search_insert() is 'Adds the draft search vectors of the items a statement inserted.';


create or replace function app_private.tg__collection_item_search_update() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.lock_index_spec(p_shared => true);
  update app_private.collection_item_search
  set search_text = app_private.collection_search_vector(new.collection_id, new.data)
  where item_id = new.id;
  return null;
end;
$$;

comment on function app_private.tg__collection_item_search_update() is 'Recomputes an item''s draft search vector after its data changed.';


create or replace function app_private.value_rows(p_fields app_private.index_field[], p_data jsonb)
returns table (
  field_id   integer,
  uniq       boolean,
  text_value text,
  num_value  double precision,
  time_value timestamptz,
  bool_value boolean,
  ref_value  uuid
)
language sql stable parallel safe as $$
  with valued as (
    select distinct f.id as field_id, f.is_unique as uniq, typed.*
    from unnest(p_fields) as f
    cross join lateral unnest(f.paths) as p
    cross join lateral jsonb_path_query(p_data, p, '{}', true) as found(value)
    cross join lateral app_private.typed_index_value(f.kind, found.value) as typed
    where num_nonnulls(typed.text_value, typed.num_value, typed.time_value, typed.bool_value, typed.ref_value) > 0
  )
  select * from valued
  union all
  select f.id, f.is_unique, null, null, null, null, null
  from unnest(p_fields) as f
  where not f.multiple and not exists (select 1 from valued v where v.field_id = f.id)
$$;

comment on function app_private.value_rows(app_private.index_field[], jsonb) is 'Value-index rows of data: each fitting value of every field, plus an empty row for a single-valued field without one.';


create or replace function app_private.collection_fields(p_collection_id uuid) returns app_private.index_field[]
language sql stable as $$
  select array(select f from app_private.index_field f where f.collection_id = p_collection_id and f.retired_at is null)
$$;

comment on function app_private.collection_fields(uuid) is 'The active indexed fields of a collection.';


create or replace function app_private.value_conflict(
  p_item_id uuid,
  p_field text,
  p_value text,
  p_ref boolean,
  p_holder_id uuid
) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'itemId', p_item_id,
    'field', p_field,
    'value', p_value,
    'ref', p_ref,
    'holderId', p_holder_id,
    'holderTitle', (
      select holder.data ->> c.title_field
      from app_public.collection_item holder
      join app_public.collection c on c.id = holder.collection_id
      where holder.id = p_holder_id
    )
  )
$$;

comment on function app_private.value_conflict(uuid, text, text, boolean, uuid) is 'One `BL015` detail entry: item, field key, wanted value, whether it is a reference, and the holder with its draft title.';


create or replace function app_private.unique_conflicts(p_ids uuid[], p_published boolean)
returns jsonb
language sql stable as $$
  with fresh as (
    select i.id as item_id, r.field_id, r.text_value, r.ref_value,
      coalesce(r.text_value, r.ref_value::text) as value, r.ref_value is not null as ref
    from app_public.collection_item i
    cross join lateral (select app_private.collection_fields(i.collection_id) as list offset 0) as f
    cross join lateral app_private.value_rows(
      f.list,
      case when p_published then i.published_data when i.deleted_at is null then i.data end
    ) as r
    where i.id = any (p_ids) and r.uniq and coalesce(r.text_value, r.ref_value::text) is not null
  ),
  taken as (
    select f.item_id, f.field_id, f.value, f.ref, o.item_id as holder_id
    from fresh f
    join app_private.collection_item_value o
      on o.field_id = f.field_id and o.uniq and o.text_value = f.text_value and o.item_id <> f.item_id
    union
    select f.item_id, f.field_id, f.value, f.ref, o.item_id
    from fresh f
    join app_private.collection_item_value o
      on o.field_id = f.field_id and o.uniq and o.ref_value = f.ref_value and o.item_id <> f.item_id
    union
    select f.item_id, f.field_id, f.value, f.ref, other.item_id
    from fresh f
    join fresh other
      on other.field_id = f.field_id and other.value = f.value and other.ref = f.ref
      and other.item_id <> f.item_id
  ),
  reported as (
    select t.*, cf.key
    from taken t
    join app_private.index_field cf on cf.id = t.field_id
    order by t.item_id, cf.key
    limit 50
  )
  select jsonb_agg(
    app_private.value_conflict(t.item_id, t.key, t.value, t.ref, t.holder_id)
    order by t.item_id, t.key
  )
  from reported t
$$;

comment on function app_private.unique_conflicts(uuid[], boolean) is 'Up to 50 unique values of the given items that another item holds, as `value_conflict` entries.';


-- A row loses its last flag by deletion: the state check forbids a row with neither.
-- Without `p_claim_unique` (reindex) the oldest item claims a duplicated value; a conflict with a
-- write still in flight raises, and the worker retries the batch.
create or replace function app_private.index_collection_items(
  p_ids uuid[],
  p_published boolean,
  p_claim_unique boolean default true
) returns void
language plpgsql volatile set jit = off as $$
begin
  perform app_private.lock_index_spec(p_shared => true);
  with fresh as (
    select i.id as item_id, r.*
    from app_public.collection_item i
    cross join lateral (select app_private.collection_fields(i.collection_id) as list offset 0) as f
    cross join lateral app_private.value_rows(
      f.list,
      case when p_published then i.published_data when i.deleted_at is null then i.data end
    ) as r
    where i.id = any (p_ids)
  ),
  stale as (
    select v.ctid as row_ref, v.in_draft, v.in_published
    from app_private.collection_item_value v
    where v.item_id = any (p_ids)
      and case when p_published then v.in_published else v.in_draft end
      and not exists (
        select 1 from fresh f
        where f.item_id = v.item_id and f.field_id = v.field_id
          and (f.text_value, f.num_value, f.time_value, f.bool_value, f.ref_value)
            is not distinct from (v.text_value, v.num_value, v.time_value, v.bool_value, v.ref_value)
      )
  ),
  dropped as (
    delete from app_private.collection_item_value v
    using stale s
    where v.ctid = s.row_ref and not (case when p_published then s.in_draft else s.in_published end)
  ),
  unflagged as (
    update app_private.collection_item_value v
    set in_draft = v.in_draft and p_published,
        in_published = v.in_published and not p_published
    from stale s
    where v.ctid = s.row_ref and (case when p_published then s.in_draft else s.in_published end)
  ),
  claimed as (
    select f.*, f.uniq and (p_claim_unique or (
      f.item_id = first_value(f.item_id) over (partition by f.field_id, f.text_value, f.ref_value order by f.item_id)
      and not exists (
        select 1 from app_private.collection_item_value o
        where o.field_id = f.field_id and o.uniq and o.item_id <> f.item_id
          and (o.text_value = f.text_value or o.ref_value = f.ref_value)
      )
    )) as claims
    from fresh f
  )
  insert into app_private.collection_item_value as v
    (item_id, field_id, uniq, text_value, num_value, time_value, bool_value, ref_value, in_draft, in_published)
  select c.item_id, c.field_id, c.claims, c.text_value, c.num_value, c.time_value, c.bool_value, c.ref_value,
    not p_published, p_published
  from claimed c
  where not exists (
    select 1 from app_private.collection_item_value v
    where v.item_id = c.item_id and v.field_id = c.field_id
      and (v.text_value, v.num_value, v.time_value, v.bool_value, v.ref_value)
        is not distinct from (c.text_value, c.num_value, c.time_value, c.bool_value, c.ref_value)
      and v.uniq = c.claims
      and case when p_published then v.in_published else v.in_draft end
  )
  -- One order across writers, so overlapping unique values end in BL015 rather than a deadlock.
  order by c.field_id, c.text_value, c.ref_value, c.item_id
  on conflict (item_id, field_id, text_value, num_value, time_value, bool_value, ref_value)
  do update set
    uniq = excluded.uniq,
    in_draft = v.in_draft or excluded.in_draft,
    in_published = v.in_published or excluded.in_published;
exception when unique_violation then
  raise exception 'A unique field value belongs to another item'
    using errcode = 'BL015', detail = coalesce(app_private.unique_conflicts(p_ids, p_published), '[]')::text;
end;
$$;

comment on function app_private.index_collection_items(uuid[], boolean, boolean) is 'Syncs the value index of the given items with their draft or, with `p_published`, live data, writing only changed rows. Raises `BL015` with the conflicts as detail when another item holds a unique value, unless `p_claim_unique` is off.';


create or replace function app_private.next_order_keys(p_collection_id uuid, p_count integer) returns text[]
language sql stable as $$
  with recursive keys(n, key) as (
    select 1, app_private.order_key_after(
      (select max(order_index) from app_public.collection_item where collection_id = p_collection_id)
    )
    union all
    select n + 1, app_private.order_key_after(key) from keys where n < p_count
  )
  select coalesce(array_agg(key order by n) filter (where n <= p_count), '{}') from keys
$$;

comment on function app_private.next_order_keys(uuid, integer) is '`p_count` order keys after the last item of a sortable collection.';


create or replace function app_private.place_collection_order_key(
  p_collection app_public.collection,
  p_data jsonb,
  p_key text default null,
  p_id uuid default null
) returns text
language plpgsql stable as $$
declare
  v_parent uuid := app_private.collection_parent_id(p_data, p_collection.parent_field);
  v_held boolean;
  v_next text;
begin
  if p_key is null then
    return (app_private.next_order_keys(p_collection.id, 1))[1];
  end if;
  select
    exists (
      select from app_public.collection_item i
      where i.collection_id = p_collection.id and i.order_index = p_key and i.id is distinct from p_id
        and app_private.collection_parent_id(i.data, p_collection.parent_field) is not distinct from v_parent
    ),
    (
      select min(i.order_index) from app_public.collection_item i
      where i.collection_id = p_collection.id and i.order_index > p_key
        and app_private.collection_parent_id(i.data, p_collection.parent_field) is not distinct from v_parent
    )
  into v_held, v_next;
  return case when v_held then app_private.order_key_between(p_key, v_next) else p_key end;
end;
$$;

comment on function app_private.place_collection_order_key(app_public.collection, jsonb, text, uuid) is 'The order key of item `p_id` with data `p_data` in a sortable collection: `p_key`, or the key right after a sibling holding it; after the last item for a null key. Callers hold the collection''s tree lock.';


create or replace function app_private.append_order_keys(p_collection_id uuid, p_ids uuid[]) returns void
language sql volatile as $$
  update app_public.collection_item i
  set order_index = placed.key
  from unnest(p_ids, app_private.next_order_keys(p_collection_id, cardinality(p_ids))) as placed(id, key)
  where i.id = placed.id
$$;

comment on function app_private.append_order_keys(uuid, uuid[]) is 'Places the given items of a sortable collection after its last item, in array order.';


create or replace function app_private.public_collection_ids(p_publishable boolean) returns uuid[]
language sql stable parallel safe as $$
  select coalesce(array_agg(id), '{}')
  from app_public.collection
  where public_read and publishable = p_publishable
$$;

comment on function app_private.public_collection_ids(boolean) is 'Public collections that are publishable or, with `p_publishable` off, not; for the item select policy.';

grant execute on function app_private.public_collection_ids(boolean) to ":DB_ROLE_USER";


create or replace function app_private.sync_index_fields(
  p_collection_id uuid,
  p_document_type text,
  p_values jsonb
) returns boolean
language plpgsql volatile as $$
declare
  v_retired integer;
  v_added integer;
begin
  update app_private.index_field f
  set retired_at = now()
  where f.retired_at is null
    and f.collection_id is not distinct from p_collection_id
    and f.document_type is not distinct from p_document_type
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_values, '[]')) as entry
      where entry ->> 'key' = f.key
        and entry ->> 'kind' = f.kind
        and (entry ->> 'multiple')::boolean = f.multiple
        and (entry ->> 'unique')::boolean = f.is_unique
        and array(select jsonb_array_elements_text(entry -> 'paths'))::jsonpath[]::text[] = f.paths::text[]
    );
  get diagnostics v_retired = row_count;

  insert into app_private.index_field (collection_id, document_type, key, kind, paths, multiple, is_unique)
  select p_collection_id, p_document_type, entry ->> 'key', entry ->> 'kind',
    array(select jsonb_array_elements_text(entry -> 'paths'))::jsonpath[],
    (entry ->> 'multiple')::boolean, (entry ->> 'unique')::boolean
  from jsonb_array_elements(coalesce(p_values, '[]')) as entry
  where not exists (
    select 1 from app_private.index_field f
    where f.retired_at is null
      and f.collection_id is not distinct from p_collection_id
      and f.document_type is not distinct from p_document_type
      and f.key = entry ->> 'key'
  );
  get diagnostics v_added = row_count;
  return v_retired + v_added > 0;
end;
$$;

comment on function app_private.sync_index_fields(uuid, text, jsonb) is 'Syncs the indexed fields of a collection or document type with spec `values`: retires fields whose definition changed or that are gone and adds new ones. Returns whether any changed.';


create or replace function app_private.sync_collections(p_collections jsonb) returns integer
language plpgsql volatile as $$
declare
  v_retired integer;
  v_changed uuid[];
  v_trees uuid[];
begin
  update app_public.collection
  set retired_at = now()
  where retired_at is null and not (coalesce(p_collections, '{}') ? name);
  get diagnostics v_retired = row_count;

  with upserted as (
    insert into app_public.collection as c (name, title_field, publishable, public_read, sortable, spec)
    select entry.key, entry.value ->> 'titleField', (entry.value ->> 'publishable')::boolean,
      (entry.value ->> 'publicRead')::boolean, (entry.value ->> 'sortable')::boolean,
      entry.value - 'dataSchema' - 'parentField' - 'slugField' - 'deleteRules'
    from jsonb_each(coalesce(p_collections, '{}')) as entry
    on conflict (name) do update
      set title_field = excluded.title_field,
          publishable = excluded.publishable,
          public_read = excluded.public_read,
          sortable = excluded.sortable,
          spec = excluded.spec,
          retired_at = null
      where c.spec is distinct from excluded.spec or c.retired_at is not null
    returning c.id
  )
  select array_agg(id) into v_changed from upserted;

  with updated as (
    update app_public.collection c
    set data_schema = coalesce(entry.value -> 'dataSchema', '{}'),
        parent_field = entry.value ->> 'parentField',
        slug_field = entry.value ->> 'slugField',
        delete_rules = coalesce(entry.value -> 'deleteRules', '[]')
    from jsonb_each(coalesce(p_collections, '{}')) as entry
    where c.name = entry.key
      and (c.data_schema, c.parent_field, c.slug_field, c.delete_rules) is distinct from (
        coalesce(entry.value -> 'dataSchema', '{}'),
        entry.value ->> 'parentField',
        entry.value ->> 'slugField',
        coalesce(entry.value -> 'deleteRules', '[]')
      )
    returning c.id, (old.parent_field, old.slug_field) is distinct from (new.parent_field, new.slug_field) as tree_changed
  )
  select array_agg(id) filter (where tree_changed) into v_trees from updated;
  v_changed := array(select distinct unnest(coalesce(v_changed, '{}') || coalesce(v_trees, '{}')));

  perform app_private.sync_index_fields(c.id, null, c.spec -> 'values')
  from app_public.collection c
  where c.id = any (v_changed);

  perform graphile_worker.add_job(
    'reindexSearch',
    json_build_object('collectionId', id),
    queue_name := 'reindex',
    job_key := 'reindex-search:collection:' || id,
    job_key_mode := 'replace'
  )
  from unnest(v_changed) as id;

  return v_retired + coalesce(cardinality(v_changed), 0);
end;
$$;

comment on function app_private.sync_collections(jsonb) is 'Upserts the synced collections, retires those the app no longer defines and replaces indexed fields whose definition changed. Queues a reindex for every collection whose index spec, parent or slug field changed. Returns how many changed or retired.';


create or replace function app_private.reindex_collection_batch(p_collection_id uuid, p_after uuid, p_limit int) returns uuid
language plpgsql volatile set jit = off as $$
declare
  v_sortable boolean := (select sortable from app_public.collection where id = p_collection_id);
  v_ids uuid[];
begin
  -- The tree lock first, as for writers, serializes the order key appends below; `nowait` keeps
  -- the batch out of deadlocks with writers that lock several items, and the worker retries it.
  if v_sortable then
    perform app_private.lock_collection_tree(p_collection_id);
  end if;
  select array_agg(id order by id) into v_ids
  from (
    select id from app_public.collection_item
    where collection_id = p_collection_id and (p_after is null or id > p_after)
    order by id
    limit p_limit
    for share nowait
  ) as batch;
  if v_ids is null then
    return null;
  end if;

  with fresh as (
    select source.id, source.collection_id, not c.publishable as draft_is_live, draft.vector as search_text,
      case
        when source.published_data is null then null
        when source.published_data = source.data then draft.vector
        else app_private.collection_search_vector(source.collection_id, source.published_data)
      end as published_search_text
    from app_public.collection_item source
    join app_public.collection c on c.id = source.collection_id
    cross join lateral (
      select app_private.collection_search_vector(source.collection_id, source.data) as vector
    ) as draft
    where source.id = any (v_ids)
  ),
  flagged as (
    update app_public.collection_item i
    set draft_is_live = fresh.draft_is_live
    from fresh
    where i.id = fresh.id and i.draft_is_live is distinct from fresh.draft_is_live
  )
  insert into app_private.collection_item_search (item_id, collection_id, search_text, published_search_text)
  select id, collection_id, search_text, published_search_text from fresh
  on conflict (item_id) do update
  set search_text = excluded.search_text,
      published_search_text = excluded.published_search_text
  where (collection_item_search.search_text, collection_item_search.published_search_text)
    is distinct from (excluded.search_text, excluded.published_search_text);

  perform app_private.index_collection_items(v_ids, false, false);
  perform app_private.index_collection_items(v_ids, true, false);

  if v_sortable then
    perform app_private.append_order_keys(p_collection_id, array(
      select id from app_public.collection_item where id = any (v_ids) and order_index is null order by id
    ));
  end if;

  return v_ids[cardinality(v_ids)];
end;
$$;

comment on function app_private.reindex_collection_batch(uuid, uuid, int) is 'Recomputes search vectors, value rows and `draft_is_live` of the next `p_limit` items after `p_after`, and appends unordered items of a sortable collection. Returns the batch''s last id, or null when done.';


-- NOTIFY payloads must stay below 8,000 bytes; 100 ids take about 4 KB.
create or replace function app_private.notify_collection_changed(
  p_collection_id uuid,
  p_item_ids uuid[],
  p_event text default 'changed'
) returns void
language plpgsql volatile as $$
begin
  perform app_private.announce_cache_change(
    'collection:changed',
    p_event,
    p_collection_id,
    case when cardinality(p_item_ids) <= 100 then p_item_ids end
  );
end;
$$;

comment on function app_private.notify_collection_changed(uuid, uuid[], text) is 'Announces on `collection:changed` that reads of the collection changed: `changed` for live reads, `draft` for draft reads only, `reindex` after a reindex. `items` names the changed items, left out after a reindex or when more than 100 changed. Records all but draft changes for `cache_changes_since`.';


create or replace function app_private.finish_collection_reindex(p_collection_id uuid) returns void
language plpgsql volatile as $$
begin
  perform app_private.lock_collection_tree(p_collection_id);
  delete from app_private.index_field where collection_id = p_collection_id and retired_at is not null;
  perform app_private.null_dangling_parents(p_collection_id);
  perform app_private.refresh_collection_paths(p_collection_id, null, false);
  perform app_private.refresh_collection_paths(p_collection_id, null, true);
  perform app_private.notify_collection_changed(p_collection_id, null, 'reindex');
end;
$$;

comment on function app_private.finish_collection_reindex(uuid) is 'Finishes a reindex: deletes retired fields with their values, makes orphaned tree items roots, rebuilds draft and live tree paths, and announces a `reindex` on `collection:changed`.';
--! EndIncluded functions/collection-index.sql

create trigger _100_collection_item_search_insert
  after insert on app_public.collection_item
  referencing new table as inserted
  for each statement
  execute function app_private.tg__collection_item_search_insert();

create trigger _100_collection_item_search_update
  after update of data on app_public.collection_item
  for each row
  when (old.data is distinct from new.data)
  execute function app_private.tg__collection_item_search_update();

alter table app_public.collection_item enable row level security;

create policy collection_item_select on app_public.collection_item
  for select using (
    (select app_public.has_permission('content_read'))
    or (
      (select app_public.has_permission('content_read_published'))
      and (
        (published_data is not null
          and collection_id = any ((select app_private.public_collection_ids(true))::uuid[]))
        or (deleted_at is null
          and collection_id = any ((select app_private.public_collection_ids(false))::uuid[]))
      )
    )
  );

create policy content_ref_select on app_public.content_ref
  for select using (
    (select app_public.has_permission('content_read'))
    or (
      in_published
      and (select app_public.has_permission('content_read_published'))
      and (source_item_id is null or exists (
        select 1 from app_public.collection_item i where i.id = source_item_id
      ))
    )
  );

grant select on app_public.collection_item to ":DB_ROLE_USER";

alter table app_public.content_ref
  add constraint content_ref_source_item_fkey
    foreign key (source_item_id) references app_public.collection_item(id) on delete cascade,
  add constraint content_ref_item_fkey
    foreign key (item_id) references app_public.collection_item(id) on delete cascade;

comment on constraint content_ref_source_item_fkey on app_public.content_ref is E'@foreignFieldName references';
comment on constraint content_ref_item_fkey on app_public.content_ref is E'@foreignFieldName usages';

--! Included functions/collection-items.sql
create or replace function app_private.writable_collection(p_name text) returns app_public.collection
language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
begin
  perform app_private.assert_content_write();
  select * into v_collection from app_public.collection where name = p_name;
  if not found then
    raise exception 'Collection % does not exist', p_name using errcode = 'BL024';
  end if;
  if v_collection.retired_at is not null then
    raise exception 'Collection % is no longer defined by the app', p_name using errcode = 'BL012';
  end if;
  return v_collection;
end;
$$;

comment on function app_private.writable_collection(text) is 'The active collection `p_name` after the `content_write` check; raises for unknown or retired collections.';


create or replace function app_private.begin_collection_write(
  p_collection_id uuid,
  p_delete boolean default false
) returns app_public.collection
language plpgsql volatile as $$
declare
  v_collection app_public.collection;
  v_rule_target boolean;
begin
  perform app_private.lock_index_spec(p_shared => true);
  select * into v_collection from app_public.collection where id = p_collection_id;
  v_rule_target := p_delete and app_private.is_delete_rule_target(v_collection.name);
  if v_rule_target then
    perform pg_advisory_xact_lock(hashtext('app_private.apply_delete_rules'));
  end if;
  if v_collection.publishable or v_rule_target then
    perform app_private.get_or_create_current_publish();
  end if;
  return v_collection;
end;
$$;

comment on function app_private.begin_collection_write(uuid, boolean) is 'Takes the locks an item write needs before its tree and item locks, in one order for every writer, and returns the collection as read under them: the shared index spec lock, deletes in a collection that delete rules target one after the other, then the draft publish, created when missing, when the write can append to it.';


create or replace function app_private.begin_item_write(p_id uuid, p_delete boolean default false)
returns app_public.collection
language sql volatile as $$
  select app_private.begin_collection_write(i.collection_id, p_delete)
  from app_public.collection_item i where i.id = p_id
$$;

comment on function app_private.begin_item_write(uuid, boolean) is 'Runs `begin_collection_write` for the collection of item `p_id`; null for an unknown item.';


create or replace function app_private.collection_write_schema(p_collection text, p_item uuid)
returns table (name text, hash text, data_schema jsonb, unique_keys text[], parent_field text, slug_field text)
language sql stable security definer set search_path = pg_catalog, public as $$
  select c.name, c.data_schema_hash, c.data_schema,
    array(select f.key from unnest(app_private.collection_fields(c.id)) as f where f.is_unique order by f.key),
    c.parent_field, c.slug_field
  from app_public.collection c
  where app_public.has_permission('content_write')
    and (c.name = p_collection or c.id = (select i.collection_id from app_public.collection_item i where i.id = p_item));
$$;

comment on function app_private.collection_write_schema(text, uuid) is 'The data schema validating a write to collection `p_collection` or item `p_item`, the keys of its unique fields and its tree fields (null outside trees). Empty without `content_write`.';

grant execute on function app_private.collection_write_schema(text, uuid) to ":DB_ROLE_USER";


create or replace function app_private.lock_collection_item(p_id uuid, p_revision integer)
returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_item app_public.collection_item;
begin
  perform app_private.assert_content_write();
  select * into v_item from app_public.collection_item where id = p_id for no key update;
  if not found then
    raise exception 'Collection item % does not exist', p_id using errcode = 'BL023';
  end if;
  if p_revision is not null and v_item.revision <> p_revision then
    raise exception 'Collection item % changed since revision %', p_id, p_revision
      using errcode = 'BL011', detail = json_build_object('revision', v_item.revision)::text;
  end if;
  if exists (select 1 from app_public.collection where id = v_item.collection_id and retired_at is not null) then
    raise exception 'The collection of item % is no longer defined by the app', p_id using errcode = 'BL012';
  end if;
  return v_item;
end;
$$;

comment on function app_private.lock_collection_item(uuid, integer) is 'Locks an item for a write after the `content_write` check. Raises when it is missing, retired or past `p_revision` (`BL011`, detail `{revision}` with the current one); a null revision skips that check.';


create or replace function app_public.create_collection_item(
  p_collection text,
  p_data jsonb,
  p_order_index text default null
) returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection := app_private.writable_collection(p_collection);
  v_id uuid;
begin
  v_collection := app_private.begin_collection_write(v_collection.id);
  if v_collection.parent_field is not null or v_collection.sortable then
    perform app_private.lock_collection_tree(v_collection.id);
  end if;
  insert into app_public.collection_item (collection_id, data, order_index, draft_is_live, created_by, updated_by)
  values (
    v_collection.id,
    app_private.without_gone_rule_refs(v_collection.delete_rules, p_data),
    case when v_collection.sortable then app_private.place_collection_order_key(v_collection, p_data, p_order_index) end,
    not v_collection.publishable,
    app_public.current_user_id(),
    app_public.current_user_id()
  )
  returning id into v_id;
  perform app_private.assert_collection_parents(v_collection.id, array[v_id]);
  perform app_private.index_collection_items(array[v_id], false);
  if v_collection.parent_field is not null then
    perform app_private.refresh_collection_paths(v_collection.id, array[v_id], false, true);
  end if;
  perform app_private.collection_items_written(v_collection.id, array[v_id]);
  return (select i from app_public.collection_item i where i.id = v_id);
end;
$$;

comment on function app_public.create_collection_item(text, jsonb, text) is 'Adds an item to a collection. A sortable collection places it at `pOrderIndex` (right after another item holding that key), or last when omitted. References to deleted items in `onDelete: remove` fields are dropped. Needs `content_write`.';


create or replace function app_public.update_collection_item(
  p_id uuid,
  p_data jsonb,
  p_revision integer
) returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
  v_tree_id uuid;
  v_item app_public.collection_item;
begin
  perform app_private.assert_content_write();
  v_collection := app_private.begin_item_write(p_id);
  p_data := app_private.without_gone_rule_refs(v_collection.delete_rules, p_data);
  select v_collection.id into v_tree_id
  from app_public.collection_item i
  where i.id = p_id and (
    i.data -> v_collection.parent_field is distinct from p_data -> v_collection.parent_field
    or i.data -> v_collection.slug_field is distinct from p_data -> v_collection.slug_field
    -- Without a revision a concurrent move is not caught below, so trees always lock.
    or (p_revision is null and v_collection.parent_field is not null)
  );
  if v_tree_id is not null then
    perform app_private.lock_collection_tree(v_tree_id);
  end if;
  v_item := app_private.lock_collection_item(p_id, p_revision);
  if v_item.data = p_data then
    return v_item;
  end if;
  update app_public.collection_item
  set data = p_data,
      revision = revision + 1,
      updated_at = now(),
      updated_by = app_public.current_user_id()
  where id = p_id
  returning * into v_item;
  if v_tree_id is not null then
    perform app_private.assert_collection_parents(v_tree_id, array[p_id]);
    perform app_private.assert_collection_acyclic(v_tree_id, p_id);
  end if;
  perform app_private.index_collection_items(array[p_id], false);
  if v_tree_id is not null then
    perform app_private.refresh_collection_paths(v_tree_id, array[p_id], false, true);
  end if;
  perform app_private.collection_items_written(v_item.collection_id, array[p_id]);
  if not v_collection.publishable then
    perform app_private.audit_collection_items('COLLECTION_ITEM_UPDATED', array[p_id]);
  end if;
  return v_item;
end;
$$;

comment on function app_public.update_collection_item(uuid, jsonb, integer) is 'Replaces an item''s draft data if still at `pRevision`; unchanged data is a no-op. In a tree a new parent must be another item of the collection outside the item''s subtree, at most 64 levels deep (`BL017`), and the slug path must be free (`BL015`). References to deleted items in `onDelete: remove` fields are dropped, also when restoring an earlier version. Needs `content_write`.';


create or replace function app_private.set_collection_item_deleted(
  p_id uuid,
  p_revision integer,
  p_deleted boolean,
  p_data jsonb default null,
  p_target_parent_id uuid default null,
  p_restore_to_root boolean default false
) returns app_public.collection_item
language plpgsql volatile as $$
declare
  v_collection app_public.collection;
  v_tree app_public.collection;
  v_item app_public.collection_item;
  v_ids uuid[];
  v_data jsonb;
  v_parent uuid;
begin
  perform app_private.assert_content_write();
  v_collection := app_private.begin_item_write(p_id, p_deleted);
  if v_collection.parent_field is not null then
    v_tree := v_collection;
    perform app_private.lock_collection_tree(v_tree.id);
  end if;
  v_item := app_private.lock_collection_item(p_id, p_revision);
  if (v_item.deleted_at is not null) = p_deleted then
    return v_item;
  end if;

  if p_deleted then
    v_ids := app_private.collection_delete_ids(array[p_id]);
    if cardinality(v_ids) > 10000 then
      raise exception 'Deleting the item would delete more than 10000 items below it'
        using errcode = 'BL019', detail = json_build_object('count', cardinality(v_ids))::text;
    end if;
    perform 1 from app_public.collection_item where id = any (v_ids) order by id for no key update;
    update app_public.collection_item
    set deleted_at = now(),
        deleted_by = app_public.current_user_id(),
        path = null,
        sort_path = null,
        slug_path = null,
        revision = revision + 1,
        updated_at = now(),
        updated_by = app_public.current_user_id()
    where id = any (v_ids) and deleted_at is null;
    perform app_private.apply_delete_rules(v_item.collection_id, v_ids);
  else
    v_data := coalesce(p_data, v_item.data);
    v_ids := array[p_id];
    if v_tree.id is not null then
      if p_restore_to_root or p_target_parent_id is not null then
        v_data := jsonb_set(v_data, array[v_tree.parent_field], app_private.collection_parent_ref(
          v_tree.name, case when not p_restore_to_root then p_target_parent_id end
        ));
      else
        v_parent := app_private.collection_parent_id(v_data, v_tree.parent_field);
        if v_parent is not null and not exists (
          select 1 from app_public.collection_item t
          where t.id = v_parent and t.collection_id = v_tree.id and t.deleted_at is null
        ) then
          raise exception 'Parent % of restored item % no longer exists; pass a target parent', v_parent, p_id
            using errcode = 'BL020';
        end if;
      end if;
      with recursive cascade (id) as (
        select p_id
        union
        select i.id
        from cascade c
        join app_public.collection_item i
          on i.collection_id = v_tree.id and i.deleted_at = v_item.deleted_at
          and app_private.collection_parent_id(i.data, v_tree.parent_field) = c.id
      )
      select array_agg(id) into v_ids from cascade;
    end if;
    perform 1 from app_public.collection_item where id = any (v_ids) order by id for no key update;
    update app_public.collection_item
    set deleted_at = null,
        deleted_by = null,
        data = app_private.without_gone_rule_refs(v_collection.delete_rules, case when id = p_id then v_data else data end),
        revision = revision + 1,
        updated_at = now(),
        updated_by = app_public.current_user_id()
    where id = any (v_ids);
    if v_tree.id is not null then
      perform app_private.assert_collection_parents(v_tree.id, v_ids);
      perform app_private.assert_collection_acyclic(v_tree.id, p_id);
    end if;
  end if;

  perform app_private.index_collection_items(v_ids, false);
  if v_tree.id is not null and not p_deleted then
    perform app_private.refresh_collection_paths(v_tree.id, v_ids, false, true);
  end if;
  perform app_private.collection_items_written(v_item.collection_id, v_ids);
  perform app_private.audit_collection_items(
    case when p_deleted then 'COLLECTION_ITEM_DELETED' else 'COLLECTION_ITEM_RESTORED' end::app_public.audit_action,
    array[p_id]);
  return (select i from app_public.collection_item i where i.id = p_id);
end;
$$;

comment on function app_private.set_collection_item_deleted(uuid, integer, boolean, jsonb, uuid, boolean) is 'Deletes or restores an item''s draft at `p_revision`, backing `deleteCollectionItem` and `restoreCollectionItem`. Tree deletes take up to 10,000 descendants along (`BL019`); restoring below a gone parent raises `BL020` without `p_target_parent_id` or `p_restore_to_root`.';


create or replace function app_public.delete_collection_item(p_id uuid, p_revision integer)
returns app_public.collection_item
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.set_collection_item_deleted(p_id, p_revision, true)
$$;

comment on function app_public.delete_collection_item(uuid, integer) is 'Deletes an item''s draft if still at `pRevision`, in trees with its descendants. Publishable items stay live until the deletion is published. Needs `content_write`.';


create or replace function app_public.restore_collection_item(
  p_id uuid,
  p_revision integer,
  p_data jsonb default null,
  p_target_parent_id uuid default null,
  p_restore_to_root boolean default false
)
returns app_public.collection_item
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.set_collection_item_deleted(p_id, p_revision, false, p_data, p_target_parent_id, p_restore_to_root)
$$;

comment on function app_public.restore_collection_item(uuid, integer, jsonb, uuid, boolean) is 'Restores a deleted item''s draft if still at `pRevision`, with the descendants deleted along with it. `pData` replaces its data, e.g. when another item took a unique value meanwhile. When its tree parent is gone, pass `pTargetParentId` or `pRestoreToRoot`. Needs `content_write`.';


create or replace function app_private.purge_collection_items(p_collection_id uuid, p_ids uuid[]) returns void
language plpgsql volatile as $$
begin
  perform app_private.audit_collection_items('COLLECTION_ITEM_PURGED', p_ids);
  delete from app_public.collection_item where id = any (p_ids);
  perform app_private.notify_collection_changed(p_collection_id, p_ids);
end;
$$;

comment on function app_private.purge_collection_items(uuid, uuid[]) is 'Deletes the given items of one collection permanently, audited, and announces the change. Checks nothing; the caller holds their locks.';


create or replace function app_public.purge_collection_item(p_id uuid, p_revision integer)
returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_item app_public.collection_item := app_private.lock_collection_item(p_id, p_revision);
begin
  if v_item.deleted_at is null or v_item.published_data is not null then
    raise exception 'Only deleted items that are not live can be deleted permanently'
      using errcode = 'BL016';
  end if;
  perform app_private.purge_collection_items(v_item.collection_id, array[p_id]);
  return v_item;
end;
$$;

comment on function app_public.purge_collection_item(uuid, integer) is 'Permanently deletes a deleted item that is not live, if still at `pRevision`. References to it then read as missing. Needs `content_write`.';


create or replace function app_public.empty_collection_trash(p_collection text) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection := app_private.writable_collection(p_collection);
  v_ids uuid[];
begin
  perform app_private.lock_collection_tree(v_collection.id);
  select array_agg(locked.id) into v_ids
  from (
    select i.id from app_public.collection_item i
    where i.collection_id = v_collection.id and i.deleted_at is not null and i.published_data is null
    order by i.id
    for update
  ) locked;
  if v_ids is null then
    return 0;
  end if;
  perform app_private.purge_collection_items(v_collection.id, v_ids);
  return cardinality(v_ids);
end;
$$;

comment on function app_public.empty_collection_trash(text) is 'Permanently deletes every deleted item of a collection that is not live. References to them then read as missing. A deleted item that is still live stays until its deletion is published. Returns the number of items deleted. Needs `content_write`.';


create or replace function app_public.move_collection_item(p_id uuid, p_order_index text)
returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
  v_tree_id uuid;
  v_item app_public.collection_item;
begin
  perform app_private.assert_content_write();
  v_collection := app_private.begin_item_write(p_id);
  if v_collection.parent_field is not null then
    v_tree_id := v_collection.id;
  end if;
  perform app_private.lock_collection_tree(v_collection.id);
  v_item := app_private.lock_collection_item(p_id, null);
  if not v_collection.sortable then
    raise exception 'Items of this collection keep no manual order' using errcode = 'BL013';
  end if;
  update app_public.collection_item
  set order_index = app_private.place_collection_order_key(v_collection, v_item.data, p_order_index, p_id),
      updated_at = now(),
      updated_by = app_public.current_user_id()
  where id = p_id
  returning * into v_item;
  if v_tree_id is not null then
    perform app_private.refresh_collection_paths(v_tree_id, array[p_id], false, true);
  end if;
  perform app_private.collection_items_written(v_item.collection_id, array[p_id], p_data_changed => false);
  perform app_private.audit_collection_items('COLLECTION_ITEM_MOVED', array[p_id]);
  return v_item;
end;
$$;

comment on function app_public.move_collection_item(uuid, text) is 'Moves an item of a sortable collection to the fractional order key `pOrderIndex`, computed by the client between its new neighbours; a key another item holds places it right after that item. Needs `content_write`.';
--! EndIncluded functions/collection-items.sql

--! Included functions/collection-writes.sql
create or replace function app_private.deleted_item(p_id uuid, p_index integer) returns jsonb
language sql stable as $$
  select jsonb_build_object('itemId', i.id, 'title', i.data ->> c.title_field, 'index', p_index)
  from app_public.collection_item i
  join app_public.collection c on c.id = i.collection_id
  where i.id = p_id
$$;

comment on function app_private.deleted_item(uuid, integer) is 'One `BL022` detail entry: the deleted item, its draft title and the position of the write that named it.';


create or replace function app_private.lock_written_items(
  p_collection_id uuid,
  p_ids uuid[],
  p_revisions integer[] default '{}'
) returns void
language plpgsql volatile as $$
declare
  v_bad record;
begin
  if cardinality(p_ids) <> (select count(distinct w.id) from unnest(p_ids) as w(id)) then
    raise exception 'A write names an item twice' using errcode = 'BL013';
  end if;
  perform 1 from app_public.collection_item i where i.id = any (p_ids) order by i.id for no key update;
  select w.n, w.id, i.revision, i.id is null or i.collection_id <> p_collection_id as missing,
    i.deleted_at is not null as deleted
  into v_bad
  from unnest(p_ids, p_revisions) with ordinality as w(id, revision, n)
  left join app_public.collection_item i on i.id = w.id
  where i.id is null or i.collection_id <> p_collection_id or i.deleted_at is not null
    or w.revision <> i.revision
  order by w.n
  limit 1;
  if not found then
    return;
  elsif v_bad.missing then
    raise exception 'Collection item % does not exist', v_bad.id using errcode = 'BL023';
  elsif v_bad.deleted then
    raise exception 'Collection item % is deleted', v_bad.id using errcode = 'BL022',
      detail = jsonb_build_array(app_private.deleted_item(v_bad.id, v_bad.n::integer - 1))::text;
  end if;
  raise exception 'Collection item % changed', v_bad.id
    using errcode = 'BL011', detail = json_build_object('revision', v_bad.revision)::text;
end;
$$;

comment on function app_private.lock_written_items(uuid, uuid[], integer[]) is 'Locks the items `p_ids` in id order. Raises when one is missing or in another collection (`BL023`), deleted (`BL022`) or past its entry in `p_revisions` (`BL011`); a null revision skips that check.';


-- At 100k items: 10k creates 2.0 s, 10k changed updates 1.1 s, 10k unchanged 40 ms, 1k reparents in a 10k tree 0.2 s.
create or replace function app_private.write_collection_items(
  p_collection text,
  p_creates jsonb,
  p_updates jsonb default '[]',
  p_revisions boolean default false
) returns table (created uuid[], changed uuid[], revisions integer[])
language plpgsql volatile security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_collection app_public.collection := app_private.writable_collection(p_collection);
  v_ids uuid[];
  v_keys text[];
  v_moved uuid[];
  v_placed uuid[];
  v_written uuid[];
  v_id uuid;
begin
  v_collection := app_private.begin_collection_write(v_collection.id);
  if jsonb_typeof(p_creates) <> 'array' or jsonb_typeof(p_updates) <> 'array'
    or jsonb_array_length(p_creates) + jsonb_array_length(p_updates) > 10000 then
    raise exception 'A write takes at most 10000 items' using errcode = 'BL013';
  end if;
  if v_collection.parent_field is not null or (v_collection.sortable and jsonb_array_length(p_creates) > 0) then
    perform app_private.lock_collection_tree(v_collection.id);
  end if;
  v_ids := array(
    select (p_updates -> u.n ->> 'id')::uuid from generate_series(0, jsonb_array_length(p_updates) - 1) as u(n) order by u.n
  );
  perform app_private.lock_written_items(v_collection.id, v_ids);

  with input as (
    select w.id, app_private.without_gone_rule_refs(v_collection.delete_rules, p_updates -> (w.n::integer - 1) -> 'data') as data
    from unnest(v_ids) with ordinality as w(id, n)
  ),
  updated as (
    update app_public.collection_item i
    set data = input.data,
        revision = i.revision + 1,
        updated_at = now(),
        updated_by = app_public.current_user_id()
    from input
    where i.id = input.id and i.data is distinct from input.data
    returning i.id,
      old.data -> v_collection.parent_field is distinct from new.data -> v_collection.parent_field as moved,
      old.data -> v_collection.slug_field is distinct from new.data -> v_collection.slug_field as renamed
  )
  select coalesce(array_agg(u.id order by u.id), '{}'),
    coalesce(array_agg(u.id order by u.id) filter (where u.moved), '{}'),
    coalesce(array_agg(u.id order by u.id) filter (where u.moved or u.renamed), '{}')
  into changed, v_moved, v_placed
  from updated u;

  if v_collection.sortable and jsonb_array_length(p_creates) > 0 then
    v_keys := app_private.next_order_keys(v_collection.id, jsonb_array_length(p_creates));
  end if;
  with fresh as materialized (
    select uuidv7() as id, f.n from generate_series(0, jsonb_array_length(p_creates) - 1) as f(n) order by f.n
  ),
  inserted as (
    insert into app_public.collection_item (id, collection_id, data, order_index, draft_is_live, created_by, updated_by)
    select f.id, v_collection.id, app_private.without_gone_rule_refs(v_collection.delete_rules, p_creates -> f.n),
      v_keys[f.n + 1], not v_collection.publishable,
      app_public.current_user_id(), app_public.current_user_id()
    from fresh f
    order by f.n
  )
  select coalesce(array_agg(f.id order by f.n), '{}') into created from fresh f;

  v_written := created || changed;
  if cardinality(v_written) > 0 then
    perform app_private.assert_collection_parents(v_collection.id, created || v_moved);
    foreach v_id in array v_moved loop
      perform app_private.assert_collection_acyclic(v_collection.id, v_id);
    end loop;
    perform app_private.index_collection_items(v_written, false);
    v_placed := created || v_placed;
    if v_collection.parent_field is not null and cardinality(v_placed) > 0 then
      perform app_private.refresh_collection_paths(v_collection.id, v_placed, false, true);
    end if;
    perform app_private.collection_items_written(v_collection.id, v_written);
    if not v_collection.publishable and cardinality(changed) > 0 then
      perform app_private.audit_collection_items('COLLECTION_ITEM_UPDATED', changed);
    end if;
  end if;
  if p_revisions then
    revisions := array(
      select i.revision
      from unnest(created || v_ids) with ordinality as w(id, n)
      join app_public.collection_item i on i.id = w.id
      order by w.n
    );
  end if;
  return next;
end;
$$;

comment on function app_private.write_collection_items(text, jsonb, jsonb, boolean) is 'Adds the items `p_creates` (data objects, in order) and replaces the drafts of `p_updates` (`{id, data}`) in one set-based write of at most 10,000 items, with the follow-ups of single writes. Returns the created ids in input order, the ids whose data changed, and with `p_revisions` the revision of every created then updated item after the write, in input order (null without); unchanged updates keep their revision.';

grant execute on function app_private.write_collection_items(text, jsonb, jsonb, boolean) to ":DB_ROLE_USER";


create or replace function app_private.upsert_key_holders(p_field app_private.index_field, p_items jsonb)
returns table (n integer, text_value text, ref_value uuid, holder_id uuid)
language sql stable as $$
  select distinct on (item.n) item.n::integer, r.text_value, r.ref_value, coalesce(t.item_id, u.item_id)
  from jsonb_array_elements(p_items) with ordinality as item(value, n)
  left join lateral app_private.value_rows(array[p_field], item.value) as r on true
  left join app_private.collection_item_value t
    on t.field_id = p_field.id and t.uniq and t.text_value = r.text_value
  left join app_private.collection_item_value u
    on u.field_id = p_field.id and u.uniq and u.ref_value = r.ref_value
  order by item.n, r.text_value nulls last, r.ref_value nulls last
$$;

comment on function app_private.upsert_key_holders(app_private.index_field, jsonb) is 'The key (text or reference value) each data object of `p_items` gives the unique field `p_field`, and the item holding it in its draft or live data. Null keys and holders when there are none.';


create or replace function app_private.begin_collection_patch(p_collection text, p_id uuid, p_revision integer)
returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection := app_private.writable_collection(p_collection);
begin
  v_collection := app_private.begin_collection_write(v_collection.id);
  if v_collection.parent_field is not null then
    perform app_private.lock_collection_tree(v_collection.id);
  end if;
  perform app_private.lock_written_items(v_collection.id, array[p_id], array[p_revision]);
  return (select i.data from app_public.collection_item i where i.id = p_id);
end;
$$;

comment on function app_private.begin_collection_patch(text, uuid, integer) is 'Takes the locks a patch of item `p_id` needs and returns its draft. Raises when the item is missing or in another collection (`BL023`), deleted (`BL022`) or past `p_revision` (`BL011`); a null revision patches the current draft.';

grant execute on function app_private.begin_collection_patch(text, uuid, integer) to ":DB_ROLE_USER";


-- Upserts take the tree lock so concurrent ones serialize; plain writes racing them end in BL011 or BL015.
create or replace function app_private.begin_collection_items(p_collection text, p_key text, p_items jsonb)
returns table (key text, id uuid, data jsonb)
language plpgsql volatile security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_collection app_public.collection := app_private.writable_collection(p_collection);
  v_field app_private.index_field;
  v_holders uuid[];
  v_texts text[];
  v_refs uuid[];
  v_deleted jsonb;
begin
  v_collection := app_private.begin_collection_write(v_collection.id);
  if p_key is not null then
    v_field := app_private.indexed_field(v_collection.id, p_key);
    if not v_field.is_unique then
      raise exception 'Field % is not unique', p_key using errcode = 'BL013';
    end if;
  end if;
  if v_collection.parent_field is not null or v_collection.sortable or p_key is not null then
    perform app_private.lock_collection_tree(v_collection.id);
  end if;
  if p_key is null then
    return;
  end if;
  select array_agg(h.holder_id order by h.n), array_agg(h.text_value order by h.n), array_agg(h.ref_value order by h.n)
  into v_holders, v_texts, v_refs
  from app_private.upsert_key_holders(v_field, p_items) h;
  perform 1 from app_public.collection_item i where i.id = any (v_holders) order by i.id for no key update;
  if exists (
    select 1 from unnest(v_holders, v_texts, v_refs) as h(holder_id, text_value, ref_value)
    where h.holder_id is not null and not exists (
      select 1 from app_private.collection_item_value v
      where v.item_id = h.holder_id and v.field_id = v_field.id and v.uniq
        and (v.text_value = h.text_value or v.ref_value = h.ref_value)
    )
  ) then
    raise exception 'An upsert key moved to another item' using errcode = 'BL011';
  end if;
  select jsonb_agg(app_private.deleted_item(i.id, h.n::integer - 1) order by h.n) into v_deleted
  from unnest(v_holders) with ordinality as h(holder_id, n)
  join app_public.collection_item i on i.id = h.holder_id
  where i.deleted_at is not null;
  if v_deleted is not null then
    raise exception 'An upsert key belongs to a deleted item' using errcode = 'BL022', detail = v_deleted::text;
  end if;
  return query
  select coalesce(h.text_value, h.ref_value::text), i.id, i.data
  from unnest(v_texts, v_refs, v_holders) with ordinality as h(text_value, ref_value, holder_id, n)
  left join app_public.collection_item i on i.id = h.holder_id
  order by h.n;
end;
$$;

comment on function app_private.begin_collection_items(text, text, jsonb) is 'Takes the locks a batch write to collection `p_collection` needs. With the unique field `p_key` it returns, for each data object of `p_items`, its key and the item holding it with its draft, locked; `BL013` when the field is not unique, `BL022` when a deleted item holds a key. Without `p_key` it returns nothing.';

grant execute on function app_private.begin_collection_items(text, text, jsonb) to ":DB_ROLE_USER";
--! EndIncluded functions/collection-writes.sql

--! Included functions/collection-publish.sql
create or replace function app_private.collection_item_publish_op(p_item app_public.collection_item, p_unpublish boolean)
returns app_public.publish_op_kind
language sql immutable as $$
  select case
    when p_item.published_data is not null and p_item.deleted_at is not null then 'delete'
    when p_item.published_data is not null and p_unpublish then 'unpublish'
    when p_item.deleted_at is null and not p_unpublish and p_item.status <> 'published' then 'publish_content'
  end::app_public.publish_op_kind
$$;

comment on function app_private.collection_item_publish_op(app_public.collection_item, boolean) is 'The publish operation syncing an item''s live state with its draft, or taking it offline with `p_unpublish`. Null when nothing is left to do.';


-- Lives here because it reads collection items, created after the publish tables.
create or replace function app_private.publish_content_fingerprint(p_tree app_public.publish_tree_kind, p_target_id uuid)
returns jsonb
language sql stable as $$
  select case when p_tree = 'collection'
    then (select jsonb_build_object('revision', revision, 'order_index', order_index)
          from app_public.collection_item where id = p_target_id)
    else (select jsonb_build_object('content_hash', content_hash)
          from app_public.document_variant where id = p_target_id)
  end
$$;

comment on function app_private.publish_content_fingerprint(app_public.publish_tree_kind, uuid) is 'The state of a `publish_content` target that a submitted publish records: a variant''s content hash or an item''s revision and order key. Applying fails the operation when it no longer matches. Null when the target is gone.';


create or replace function app_private.collection_items_written(
  p_collection_id uuid,
  p_ids uuid[],
  p_unpublish boolean default null,
  p_data_changed boolean default true
) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
  v_publish_id uuid;
begin
  select * into v_collection from app_public.collection where id = p_collection_id;
  if p_data_changed then
    perform app_private.sync_item_refs(p_ids, not v_collection.publishable);
  end if;
  perform app_private.notify_collection_changed(
    p_collection_id, p_ids, case when v_collection.publishable then 'draft' else 'changed' end);
  if not v_collection.publishable then
    return null;
  end if;
  v_publish_id := app_private.get_or_create_current_publish();
  if v_publish_id is null then
    return null;
  end if;

  with queued as (
    select i.id, app_private.collection_item_publish_op(i, coalesce(p_unpublish, not p_data_changed and exists (
             select 1 from app_public.publish_operation po
             where po.publish_id = v_publish_id and po.tree = 'collection' and po.target_id = i.id
               and po.status = 'pending' and po.operation = 'unpublish'
           ))) as operation,
           jsonb_build_object('collection', v_collection.name, 'title', i.data->>v_collection.title_field) as payload
    from app_public.collection_item i
    where i.id = any (p_ids)
  ),
  superseded as (
    update app_public.publish_operation po
    set status = 'skipped',
        error_reason = coalesce('superseded by ' || q.operation, 'superseded: nothing left to publish'),
        updated_at = now()
    from queued q
    where po.publish_id = v_publish_id and po.tree = 'collection' and po.target_id = q.id
      and po.status = 'pending' and po.operation is distinct from q.operation
  )
  insert into app_public.publish_operation (publish_id, tree, operation, target_id, payload, created_by)
  select v_publish_id, 'collection', q.operation, q.id, q.payload, app_public.current_user_id()
  from queued q
  where q.operation is not null
  on conflict (publish_id, tree, target_id, operation) do update
  set payload = excluded.payload,
      status = 'pending',
      error_reason = null,
      created_by = excluded.created_by,
      created_via = excluded.created_via,
      updated_at = now();

  perform app_private.add_publish_contributor(v_publish_id);
  return v_publish_id;
end;
$$;

comment on function app_private.collection_items_written(uuid, uuid[], boolean, boolean) is 'Follows up item writes: syncs draft references when `p_data_changed` and, in a publishable collection, queues each item''s operation in the draft publish and returns that publish (null otherwise). `p_unpublish` takes items offline, off publishes them; null keeps a pending unpublish when the write leaves the data. Announces every call on `collection:changed`, as `draft` in a publishable collection.';


create or replace function app_public.queue_collection_item_unpublish(p_id uuid)
returns app_public.publish_operation
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_item app_public.collection_item;
  v_publish_id uuid;
begin
  perform app_private.assert_content_write();
  perform app_private.begin_item_write(p_id);
  v_item := app_private.lock_collection_item(p_id, null);
  v_publish_id := app_private.collection_items_written(v_item.collection_id, array[p_id], true, false);
  return (
    select po from app_public.publish_operation po
    where po.publish_id = v_publish_id and po.tree = 'collection' and po.target_id = p_id
      and po.operation = 'unpublish' and po.status = 'pending'
  );
end;
$$;

comment on function app_public.queue_collection_item_unpublish(uuid) is 'Queues taking a live item of a publishable collection offline with the draft publish, replacing its pending publish. Returns the queued operation; null when the item is not live. Needs `content_write`.';

grant execute on function app_public.queue_collection_item_unpublish(uuid) to ":DB_ROLE_USER";


create or replace function app_public.queue_collection_item_publish(p_id uuid)
returns app_public.publish_operation
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_item app_public.collection_item;
  v_publish_id uuid;
begin
  perform app_private.assert_content_write();
  perform app_private.begin_item_write(p_id);
  v_item := app_private.lock_collection_item(p_id, null);
  if v_item.deleted_at is not null then
    return null;
  end if;
  v_publish_id := app_private.collection_items_written(v_item.collection_id, array[p_id], false, false);
  return (
    select po from app_public.publish_operation po
    where po.publish_id = v_publish_id and po.tree = 'collection' and po.target_id = p_id
      and po.operation = 'publish_content' and po.status = 'pending'
  );
end;
$$;

comment on function app_public.queue_collection_item_publish(uuid) is 'Queues making the draft of an item of a publishable collection live with the draft publish, replacing its pending unpublish, e.g. after it was taken offline. Returns the queued operation; null when the draft is live already or deleted. Needs `content_write`.';

grant execute on function app_public.queue_collection_item_publish(uuid) to ":DB_ROLE_USER";


-- Security definer: under RLS the enum quals on publish_operation only filter
-- (50-item grid page with the column: 3.2 ms invoker vs 1.9 ms definer).
create or replace function app_private.pending_collection_op(p_item_id uuid)
returns app_public.publish_op_kind
language sql stable security definer set search_path = pg_catalog, public as $$
  select po.operation
  from app_public.publish p
  join app_public.publish_operation po on po.publish_id = p.id
  where p.status = 'draft' and po.tree = 'collection' and po.target_id = p_item_id
    and po.status = 'pending' and app_public.has_permission('publish_read')
$$;

comment on function app_private.pending_collection_op(uuid) is 'The operation the draft publish holds for a collection item. Null when none or without `publish_read`.';

grant execute on function app_private.pending_collection_op(uuid) to ":DB_ROLE_USER";


-- Row-only, so the planner inlines it and by-id batches never build whole rows.
create or replace function app_public.collection_item_pending_operation(p_item app_public.collection_item)
returns app_public.publish_op_kind
language sql stable as $$
  select app_private.pending_collection_op(p_item.id)
$$;

comment on function app_public.collection_item_pending_operation(app_public.collection_item) is 'The operation queued for the item in the draft publish: `publish_content`, `unpublish` or `delete`. Null when nothing is queued or without `publish_read`.';

grant execute on function app_public.collection_item_pending_operation(app_public.collection_item) to ":DB_ROLE_USER";


create or replace function app_private.set_collection_items_live(p_ids uuid[], p_live boolean) returns void
language plpgsql volatile as $$
begin
  update app_public.collection_item
  set published_data = case when p_live then data end,
      published_order_index = case when p_live then order_index end,
      published_at = case when p_live then now() end
  where id = any (p_ids)
    and case when p_live then status <> 'published' and deleted_at is null else published_data is not null end;

  update app_private.collection_item_search
  set published_search_text = case when p_live then search_text end
  where item_id = any (p_ids)
    and published_search_text is distinct from case when p_live then search_text end;

  delete from app_private.collection_item_value
  where item_id = any (p_ids) and not in_draft;

  update app_private.collection_item_value
  set in_published = p_live
  where item_id = any (p_ids) and in_published <> p_live;

  perform app_private.set_item_refs_live(p_ids, p_live);
end;
$$;

comment on function app_private.set_collection_items_live(uuid[], boolean) is 'Makes the drafts of the given items live, or with `p_live` off takes them offline; live tree paths are left to the caller. Never pass deleted items to make live.';


-- Chunks commit separately, holding item locks one chunk at a time. Offline operations go
-- first, freeing live slug paths before items claim them.
-- 100k items: 10k-item pass 0.95 s in a tree, 0.8 s flat; rename or unpublish over 10k live descendants 0.3 s.
create or replace function app_private.apply_collection_ops(p_publish_id uuid, p_limit integer)
returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_op_ids uuid[] := array(
    select id from app_public.publish_operation
    where publish_id = p_publish_id and tree = 'collection' and status = 'pending'
    order by operation = 'publish_content', id
    limit p_limit
  );
  v_taken uuid[] := '{}';
  v_detail jsonb;
  v_live uuid[];
  v_offline uuid[];
  v_changed uuid[];
begin
  perform app_private.lock_collection_tree(c.id)
  from app_public.collection c
  where c.parent_field is not null and c.id in (
    select i.collection_id from app_public.publish_operation po
    join app_public.collection_item i on i.id = po.target_id
    where po.id = any (v_op_ids)
  )
  order by c.id;
  -- After the tree locks, as user writes do: a delete committing meanwhile is then seen below.
  perform 1 from app_public.collection_item
  where id in (select target_id from app_public.publish_operation where id = any (v_op_ids))
  order by id
  for no key update;
  loop
    begin
      with ops as (
        select po.id, po.target_id, po.operation, i.published_data is not null as was_live,
               case
                 when i.id is null
                   or not (po.operation = 'unpublish' or (i.deleted_at is not null) = (po.operation = 'delete'))
                   then 'skipped'
                 when po.operation = 'publish_content' and po.expected_prior_state is not null
                   and po.expected_prior_state is distinct from app_private.publish_content_fingerprint(po.tree, po.target_id)
                   then 'failed'
                 else 'applied'
               end::app_public.publish_op_status as outcome
        from app_public.publish_operation po
        left join app_public.collection_item i on i.id = po.target_id
        where po.id = any (v_op_ids) and po.target_id <> all (v_taken)
      ),
      marked as (
        update app_public.publish_operation po
        set status = o.outcome,
            error_reason = case o.outcome
              when 'skipped' then 'superseded: the item changed or is gone'
              when 'failed' then 'Changed after the publish was submitted'
            end,
            applied_at = now(),
            applied_by = case when o.outcome = 'applied' then s.applied_by end,
            applied_via = case when o.outcome = 'applied' then s.applied_via end,
            updated_at = now()
        from ops o
        cross join (
          select app_private.publish_submitter(p_publish_id) as applied_by,
                 app_private.publish_submitter_via(p_publish_id) as applied_via
        ) s
        where po.id = o.id
      )
      select array_agg(target_id) filter (where outcome = 'applied' and operation = 'publish_content'),
             array_agg(target_id) filter (where outcome = 'applied' and operation <> 'publish_content'),
             array_agg(id) filter (where outcome = 'applied' and (operation = 'publish_content' or was_live))
      into v_live, v_offline, v_changed
      from ops;

      perform app_private.set_collection_items_live(v_offline, false);
      perform app_private.set_collection_items_live(v_live, true);
      insert into app_private.collection_publish_moved_item (publish_id, item_id, collection)
      select p_publish_id, moved.id, refreshed.name
      from (
        select c.name, app_private.refresh_collection_paths(c.id, array_agg(i.id), true, true) as ids
        from app_public.collection_item i
        join app_public.collection c on c.id = i.collection_id and c.parent_field is not null and c.publishable
        where i.id = any (v_offline || v_live)
        group by c.id
      ) refreshed
      cross join lateral unnest(refreshed.ids) as moved(id)
      on conflict do nothing;
      perform app_private.record_collection_item_history(p_publish_id, v_changed);
      exit;
    exception when others then
      if sqlstate = 'BL015' and cardinality(v_taken) = 0 then
        get stacked diagnostics v_detail = pg_exception_detail;
        v_taken := array(select (e ->> 'itemId')::uuid from jsonb_array_elements(v_detail) e);
        update app_public.publish_operation po
        set status = 'failed',
            error_reason = format('Its live path %s belongs to another live item', e ->> 'value'),
            applied_at = now(),
            updated_at = now()
        from jsonb_array_elements(v_detail) e
        where po.id = any (v_op_ids) and po.target_id = (e ->> 'itemId')::uuid;
        continue;
      end if;
      update app_public.publish_operation
      set status = 'failed', error_reason = sqlerrm, applied_at = now(), updated_at = now()
      where id = any (v_op_ids) and target_id <> all (v_taken);
      exit;
    end;
  end loop;
  return cardinality(v_op_ids);
end;
$$;

comment on function app_private.apply_collection_ops(uuid, integer) is 'Applies up to `p_limit` pending collection operations of a publish and returns how many it took; call until it returns less than `p_limit`. Skips operations whose item is gone and fails items whose draft changed after the publish was submitted. A taken live slug path fails only its item; other errors fail the whole pass.';

grant execute on function app_private.apply_collection_ops(uuid, integer) to ":DB_ROLE_USER";


create or replace function app_private.purge_deleted_collection_items(p_retention_days integer) returns integer
language sql volatile as $$
  with purged as (
    delete from app_public.collection_item
    where deleted_at < now() - make_interval(days => p_retention_days)
      and published_data is null
    returning 1
  )
  select count(*)::integer from purged
$$;

comment on function app_private.purge_deleted_collection_items(integer) is 'Removes items deleted more than `p_retention_days` ago that are not live. Returns how many.';
--! EndIncluded functions/collection-publish.sql

--! Included functions/collection-query.sql
create or replace function app_private.readable_collection(p_name text, p_published boolean) returns app_public.collection
language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
begin
  select * into v_collection from app_public.collection where name = p_name;
  if not found then
    raise exception 'Collection % does not exist', p_name using errcode = 'BL024';
  end if;
  perform app_private.assert_content_read(p_published and v_collection.public_read);
  return v_collection;
end;
$$;

comment on function app_private.readable_collection(text, boolean) is 'The collection `p_name` after checking `content_read`, or `content_read_published` for live reads of a public collection.';

grant execute on function app_private.readable_collection(text, boolean) to ":DB_ROLE_USER";


create or replace function app_private.indexed_field(p_collection_id uuid, p_key text) returns app_private.index_field
language plpgsql stable as $$
declare
  v_field app_private.index_field;
begin
  select * into v_field
  from app_private.index_field
  where collection_id = p_collection_id and key = p_key and retired_at is null;
  if not found then
    raise exception 'Field % is not indexed', p_key using errcode = 'BL013';
  end if;
  return v_field;
end;
$$;

comment on function app_private.indexed_field(uuid, text) is 'The active indexed field `p_key`; raises `BL013` when the collection does not index it.';


create or replace function app_private.readable_tree(p_collection_id uuid, p_published boolean) returns app_public.collection
language plpgsql stable as $$
declare
  v_collection app_public.collection;
begin
  select * into v_collection from app_public.collection where id = p_collection_id;
  perform app_private.readable_collection(v_collection.name, p_published);
  if v_collection.parent_field is null then
    raise exception 'Items of collection % form no tree', v_collection.name using errcode = 'BL013';
  end if;
  return v_collection;
end;
$$;

comment on function app_private.readable_tree(uuid, boolean) is 'The collection `p_collection_id` after the read check; raises `BL013` when it is no tree.';


create or replace function app_private.collection_time_column(p_collection app_public.collection, p_key text) returns text
language plpgsql immutable as $$
begin
  if p_key = '$publishedAt' and not p_collection.publishable then
    raise exception 'Items of collection % are not published', p_collection.name using errcode = 'BL013';
  end if;
  return case p_key
    when '$createdAt' then 'created_at'
    when '$updatedAt' then 'updated_at'
    when '$publishedAt' then 'published_at'
  end;
end;
$$;

comment on function app_private.collection_time_column(app_public.collection, text) is 'The item column of a system time key; raises `BL013` for `$publishedAt` in a collection without a publish flow.';


create or replace function app_private.collection_sort_path_column(p_live boolean) returns text
language sql immutable as $$
  select case when p_live then 'published_sort_path' else 'sort_path' end
$$;

comment on function app_private.collection_sort_path_column(boolean) is 'The draft or, with `p_live`, live sort path column.';


create or replace function app_private.collection_range_sql(p_alias text, p_live boolean, p_collection text, p_sort_path text) returns text
language sql immutable as $$
  select format('%I.collection_id = %s and ', p_alias, p_collection) || app_private.sort_path_range_sql(
    format('%I.%I', p_alias, app_private.collection_sort_path_column(p_live)), p_sort_path)
$$;

comment on function app_private.collection_range_sql(text, boolean, text, text) is 'SQL selecting items `p_alias` of `p_collection` at or below sort path `p_sort_path`, in the draft or with `p_live` the live tree; both are SQL expressions.';


-- Range over the tree index (100k items): 10k-item subtree page 0.4 ms, posts referencing it by date 17 ms.
create or replace function app_private.collection_subtree_sql(p_alias text, p_anchor jsonb, p_published boolean) returns text
language plpgsql stable as $$
declare
  v_anchor app_public.collection_item;
  v_collection app_public.collection;
  v_live boolean;
  v_sort text;
begin
  if not pg_input_is_valid(p_anchor #>> '{}', 'uuid') then
    raise exception 'Value % does not name an item', p_anchor using errcode = 'BL013';
  end if;
  select * into v_anchor from app_public.collection_item where id = (p_anchor #>> '{}')::uuid;
  if not found then
    return 'false';
  end if;
  v_collection := app_private.readable_tree(v_anchor.collection_id, p_published);
  v_live := p_published and v_collection.publishable;
  v_sort := case when v_live then v_anchor.published_sort_path else v_anchor.sort_path end;
  if v_sort is null then
    return 'false';
  end if;
  return app_private.collection_range_sql(p_alias, v_live, quote_literal(v_collection.id), quote_literal(v_sort));
end;
$$;

comment on function app_private.collection_subtree_sql(text, jsonb, boolean) is 'SQL selecting items `p_alias` at or below item `p_anchor`, in the draft or with `p_published` the live tree; `false` when the anchor is missing, deleted or not live. Raises when the collection is unreadable or no tree.';


create or replace function app_private.collection_subtrees_sql(p_alias text, p_anchors jsonb, p_published boolean) returns text
language plpgsql stable as $$
begin
  if jsonb_typeof(p_anchors) <> 'array' then
    return app_private.collection_subtree_sql(p_alias, p_anchors, p_published);
  end if;
  if jsonb_array_length(p_anchors) not between 1 and 50 then
    raise exception 'A subtree condition takes 1 to 50 items' using errcode = 'BL013';
  end if;
  return '(' || (
    select string_agg(app_private.collection_subtree_sql(p_alias, anchor, p_published), ' or ')
    from jsonb_array_elements(p_anchors) as anchor
  ) || ')';
end;
$$;

comment on function app_private.collection_subtrees_sql(text, jsonb, boolean) is 'SQL selecting items `p_alias` at or below item `p_anchors`, or below any of a list of up to 50; see `collection_subtree_sql`.';


create or replace function app_private.collection_within_split(
  p_field app_private.index_field,
  p_published boolean,
  p_condition jsonb,
  p_column text,
  out o_condition jsonb,
  out o_within text
)
language plpgsql stable as $$
begin
  o_condition := p_condition;
  if p_field.kind = 'uuid' and jsonb_typeof(p_condition) = 'object' and p_condition ? 'within' then
    o_within := format('%s = any (array(select s.id from app_public.collection_item s where %s))',
      p_column, app_private.collection_subtrees_sql('s', p_condition -> 'within', p_published));
    o_condition := p_condition - 'within';
  end if;
end;
$$;

comment on function app_private.collection_within_split(app_private.index_field, boolean, jsonb, text) is 'Takes `within` out of a reference condition: the rest of the condition and a test that `p_column` points at or below one of its items.';


create or replace function app_private.status_filter_sql(p_condition jsonb) returns text
language plpgsql stable as $$
declare
  v_condition jsonb := case jsonb_typeof(p_condition) when 'object' then p_condition
    else jsonb_build_object('eq', p_condition) end;
  v_statuses app_public.document_status[] := enum_range(null::app_public.document_status);
  v_op text;
  v_operand jsonb;
  v_named jsonb;
begin
  if v_condition = '{}' then
    raise exception 'Empty condition for field $status' using errcode = 'BL013';
  end if;
  for v_op, v_operand in select e.key, e.value from jsonb_each(v_condition) as e loop
    v_named := case
      when v_op in ('eq', 'ne') then jsonb_build_array(v_operand)
      when v_op in ('in', 'notIn') and jsonb_typeof(v_operand) = 'array' then v_operand
      else '[]'
    end;
    if v_named = '[]' or exists (
      select from jsonb_array_elements(v_named) as s
      where jsonb_typeof(s) <> 'string' or not pg_input_is_valid(s #>> '{}', 'app_public.document_status')
    ) then
      raise exception 'Field $status takes draft, published or changed, with a value, ne, in or notIn'
        using errcode = 'BL013';
    end if;
    v_statuses := array(
      select s from unnest(v_statuses) as s where (v_named ? s::text) = (v_op in ('eq', 'in'))
    );
  end loop;
  return case cardinality(v_statuses)
    when 0 then 'false'
    when 1 then format('(case when i.deleted_at is null then i.status end) = %L', v_statuses[1])
    else format('(case when i.deleted_at is null then i.status end) = any (%L)', v_statuses)
  end;
end;
$$;

comment on function app_private.status_filter_sql(jsonb) is 'A `$status` condition as a test over items `i`: the statuses it leaves, so `ne` and `notIn` walk `collection_item_live_status_idx` as `eq` and `in` do. The test is on the index''s expression, the status of an item that is not deleted. Raises `BL013` for a value that is no status and for any other condition.';


create or replace function app_private.collection_key_sql(
  p_collection app_public.collection,
  p_published boolean,
  p_key text,
  p_condition jsonb,
  p_join boolean,
  out o_join text,
  out o_test text
)
language plpgsql stable as $$
declare
  v_live boolean := p_published and p_collection.publishable;
  v_column text;
  v_field app_private.index_field;
  v_alias text;
begin
  if p_key = '$id' then
    o_test := app_private.filter_condition_sql(p_key, 'uuid', p_condition, 'i.id');
  elsif p_key in ('$createdAt', '$updatedAt', '$publishedAt') then
    v_column := 'i.' || app_private.collection_time_column(p_collection, p_key);
    o_test := app_private.filter_condition_sql(p_key, 'time', p_condition, v_column,
      case when p_key = '$publishedAt' then v_column || ' is null' end);
  elsif p_key = '$status' then
    if not p_collection.publishable then
      raise exception 'Items of collection % are not published', p_collection.name using errcode = 'BL013';
    end if;
    if p_published then
      raise exception 'Live items have no status to filter by' using errcode = 'BL013';
    end if;
    o_test := app_private.status_filter_sql(p_condition);
  elsif p_key in ('$within', '$notWithin') and p_collection.parent_field is not null then
    o_test := format(case when p_key = '$within' then '%s' else '(%s) is not true' end,
      app_private.collection_subtrees_sql('i', p_condition, p_published));
  elsif p_key = '$slugPath' and p_collection.slug_field is not null then
    v_column := case when v_live then 'i.published_slug_path' else 'i.slug_path' end;
    o_test := app_private.filter_condition_sql(p_key, 'path', p_condition, v_column, v_column || ' is null');
  else
    v_field := app_private.indexed_field(p_collection.id, p_key);
    v_alias := case when p_join or v_field.multiple then 'f' else 'v' end || v_field.id;
    if v_field.multiple then
      o_test := app_private.list_field_sql('app_private.collection_item_value', 'item_id = i.id', v_field,
        p_published, v_live, p_condition, v_alias);
      return;
    end if;
    o_test := (app_private.field_value_test(v_field, p_published, p_condition, v_alias)).o_test;
    if p_join then
      o_join := (app_private.value_sql('app_private.collection_item_value', 'item_id = i.id', v_field, v_live, v_alias, o_test)).o_join;
      o_test := null;
    else
      o_join := format(' left join app_private.collection_item_value %1$I on %1$I.item_id = i.id and %2$s',
        v_alias, app_private.value_row_sql(v_field, v_live, v_alias));
    end if;
  end if;
end;
$$;

comment on function app_private.collection_key_sql(app_public.collection, boolean, text, jsonb, boolean) is 'A join and a test over items `i` for one filter key: `$id`, an item timestamp, `$status` of a publishable collection''s drafts (one of its three statuses with a value, `ne`, `in` or `notIn`), `$within`/`$notWithin` and `$slugPath` in trees, or an indexed field. With `p_join` a single-valued field joins its value row with the test; without it the field left-joins its row (alias `v<field id>`, the same for every condition on it) and returns the test.';


create or replace function app_private.field_value_test(
  p_field app_private.index_field,
  p_published boolean,
  p_condition jsonb,
  p_alias text,
  out o_test text,
  out o_ops text[]
)
language plpgsql stable as $$
declare
  v_column text := format('%I.%I', p_alias, app_private.index_value_column(p_field.kind));
  v_split record := app_private.collection_within_split(p_field, p_published, p_condition, v_column);
begin
  o_test := app_private.filter_condition_sql(p_field.key, p_field.kind, v_split.o_condition, v_column,
    app_private.empty_index_row_sql(p_alias), v_split.o_within);
  o_ops := array(select t.op from app_private.filter_tests(p_field.key, p_field.kind, v_split.o_condition, v_column) as t)
    || case when v_split.o_within is not null then '{some}'::text[] else '{}' end;
end;
$$;

comment on function app_private.field_value_test(app_private.index_field, boolean, jsonb, text) is 'A condition on single-valued field `p_field` as a test on value row `p_alias`, with the kinds of its tests (see `filter_tests`).';


create or replace function app_private.list_field_sql(
  p_table text,
  p_owner text,
  p_field app_private.index_field,
  p_published boolean,
  p_live boolean,
  p_condition jsonb,
  p_alias text
) returns text
language plpgsql stable as $$
declare
  v_column text := format('%I.%I', p_alias, app_private.index_value_column(p_field.kind));
  v_split record := app_private.collection_within_split(p_field, p_published, p_condition, v_column);
  v_sql text;
begin
  select string_agg((app_private.value_sql(p_table, p_owner, p_field, p_live, p_alias, t.test, t.negated)).o_condition, ' and ')
  into v_sql
  from app_private.filter_list_tests(p_field.key, p_field.kind, v_split.o_condition, v_column, v_split.o_within) as t;
  return v_sql;
end;
$$;

comment on function app_private.list_field_sql(text, text, app_private.index_field, boolean, boolean, jsonb, text) is 'The `[not] exists` conditions of a condition on list field `p_field` over the draft or, with `p_live`, live rows of value table `p_table` whose owner matches `p_owner`.';


create or replace function app_private.collection_sort_pushdown(
  p_collection app_public.collection,
  p_published boolean,
  p_filter jsonb,
  p_sort text,
  out o_rest jsonb,
  out o_test text,
  out o_values boolean,
  out o_empties boolean
)
language plpgsql stable as $$
declare
  v_field app_private.index_field;
  v_negated jsonb := case when jsonb_typeof(p_filter -> '$not') = 'object' then p_filter -> '$not' end;
  v_part record;
begin
  o_rest := p_filter;
  o_values := true;
  o_empties := true;
  if p_sort like '$%' or jsonb_typeof(p_filter) is distinct from 'object' then
    return;
  end if;
  perform count(*) from app_private.filter_parts(p_filter);
  v_field := app_private.indexed_field(p_collection.id, p_sort);
  if p_filter ? p_sort then
    v_part := app_private.field_value_test(v_field, p_published, p_filter -> p_sort, 's');
    o_test := v_part.o_test;
    o_values := not 'empty' = any (v_part.o_ops);
    o_empties := not v_part.o_ops && '{some,exists,all}'::text[];
    o_rest := o_rest - p_sort;
  end if;
  if (select array_agg(k) from jsonb_object_keys(v_negated) as k) = array[p_sort] then
    v_part := app_private.field_value_test(v_field, p_published, v_negated -> p_sort, 's');
    if v_part.o_ops <@ '{some}'::text[] then
      o_test := concat_ws(' and ', o_test, format('not (%s)', v_part.o_test));
      o_rest := o_rest - '$not';
    end if;
  end if;
  o_rest := nullif(o_rest, '{}');
end;
$$;

comment on function app_private.collection_sort_pushdown(app_public.collection, boolean, jsonb, text) is 'Splits a filter of a page sorted by field `p_sort`: `o_test` holds its top-level condition on the field and a `$not` of only positive tests on it, as a test on value rows `s`; `o_values` and `o_empties` tell whether value or empty rows can match; `o_rest` is the filter left for the WHERE clause, null when nothing is left. Checks the whole filter first, so its limits hold before the split.';


create or replace function app_private.collection_items_from(
  p_collection app_public.collection,
  p_published boolean,
  p_filter jsonb,
  p_search text
) returns text
language plpgsql stable as $$
declare
  v_live boolean := p_published and p_collection.publishable;
  v_search text := '';
  v_joins text[] := '{}';
  v_branches integer[] := '{}';
  v_tests text[] := '{}';
  v_part record;
  v_key record;
begin
  if p_search is not null then
    v_search := format(
      ' join app_private.collection_item_search search on search.item_id = i.id and search.collection_id = %L and search.%I @@ app_private.prefix_search_query(%L)',
      p_collection.id, case when v_live then 'published_search_text' else 'search_text' end, p_search);
  end if;
  for v_part in select * from app_private.filter_parts(p_filter) loop
    v_key := app_private.collection_key_sql(p_collection, p_published, v_part.key, v_part.condition, v_part.branch = 0);
    if v_key.o_join is not null and v_key.o_join <> all (v_joins) then
      v_joins := v_joins || v_key.o_join;
    end if;
    if v_key.o_test is not null then
      v_branches := v_branches || v_part.branch;
      v_tests := v_tests || v_key.o_test;
    end if;
  end loop;
  return v_search || array_to_string(v_joins, '') || ' where ' || concat_ws(' and ',
    format('i.collection_id = %L', p_collection.id),
    case when v_live then 'i.published_data is not null' else 'i.deleted_at is null' end,
    app_private.filter_where_sql(v_branches, v_tests));
end;
$$;

comment on function app_private.collection_items_from(app_public.collection, boolean, jsonb, text) is 'Joins and WHERE clause over items `i` for a filter and search text, as `collection_items` documents them.';


-- Each arm walks its own index in order.
create or replace function app_private.collection_sort_arms(
  p_collection app_public.collection,
  p_published boolean,
  p_sort text,
  p_desc boolean,
  p_after uuid,
  p_test text,
  p_values boolean,
  p_empties boolean
) returns table (branch integer, conditions text, sort_value text, ordering text)
language plpgsql stable as $$
declare
  v_live boolean := p_published and p_collection.publishable;
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_compare text := case when p_desc then '<' else '>' end;
  v_field app_private.index_field := app_private.indexed_field(p_collection.id, p_sort);
  v_rows text := app_private.value_row_sql(v_field, v_live, 's');
  v_anchor_empty boolean;
  v_anchor text;
begin
  if v_field.multiple or v_field.kind = 'boolean' then
    raise exception 'Field % cannot be sorted by', p_sort using errcode = 'BL013';
  end if;
  sort_value := format('s.%I', app_private.index_value_column(v_field.kind));
  if p_after is not null then
    select num_nulls(v.text_value, v.num_value, v.time_value, v.bool_value, v.ref_value) = 5,
      format('(%L::%s, %L::uuid)', coalesce(v.text_value, v.num_value::text, v.time_value::text, v.ref_value::text),
        case v_field.kind when 'text' then 'text' when 'number' then 'double precision' when 'time' then 'timestamptz' else 'uuid' end,
        p_after)
    into v_anchor_empty, v_anchor
    from app_private.collection_item_value v
    where v.item_id = p_after and v.field_id = v_field.id
      and case when v_live then v.in_published else v.in_draft end;
    if not found or (not p_values and not v_anchor_empty) then
      raise exception 'Item % is not part of this listing', p_after using errcode = 'BL014';
    end if;
  end if;
  if p_values and (p_after is null or not v_anchor_empty or p_desc) then
    branch := 0;
    conditions := concat_ws(' and ', v_rows, sort_value || ' is not null', p_test,
      case when p_after is not null and not v_anchor_empty then format('(%s, s.item_id) %s %s', sort_value, v_compare, v_anchor) end);
    ordering := format('%1$s %2$s, s.item_id %2$s', sort_value, v_direction);
    return next;
  end if;
  if p_empties and (p_after is null or v_anchor_empty or not p_desc) then
    branch := 1;
    conditions := concat_ws(' and ', v_rows, app_private.empty_index_row_sql('s'),
      case when p_after is not null and v_anchor_empty then format('s.item_id %s %L', v_compare, p_after) end);
    ordering := format('s.item_id %s', v_direction);
    return next;
  end if;
end;
$$;

comment on function app_private.collection_sort_arms(app_public.collection, boolean, text, boolean, uuid, text, boolean, boolean) is 'The arms of a page sorted by field `p_sort` over value rows `s`: 0 for values (with `p_values`, narrowed by `p_test`), 1 for empty rows (with `p_empties`), each with its conditions including the cursor, its sort value and order. Raises `BL013` for an unsortable field and `BL014` for a cursor outside the listing.';


create or replace function app_private.collection_sort_sql(
  p_collection app_public.collection,
  p_published boolean,
  p_from text,
  p_sort text,
  p_desc boolean,
  p_after uuid,
  p_limit integer,
  p_offset integer,
  p_arms jsonb default null
) returns text
language plpgsql stable as $$
declare
  v_live boolean := p_published and p_collection.publishable;
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_compare text := case when p_desc then '<' else '>' end;
  v_order text;
  v_arm record;
  v_arms text[] := '{}';
begin
  if p_sort in ('$id', '$createdAt', '$updatedAt', '$publishedAt', '$order', '$tree') then
    if p_sort = '$order' and not p_collection.sortable then
      raise exception 'Items of this collection keep no manual order' using errcode = 'BL013';
    end if;
    if p_sort = '$tree' and p_collection.parent_field is null then
      raise exception 'Items of this collection form no tree' using errcode = 'BL013';
    end if;
    v_order := case
      when p_sort in ('$updatedAt', '$publishedAt') then '%1$I.' || app_private.collection_time_column(p_collection, p_sort)
      when p_sort = '$order' then case when v_live then '%1$I.published_order_index' else '%1$I.order_index' end
      when p_sort = '$tree' then case when v_live then '%1$I.published_sort_path' else '%1$I.sort_path' end
      else '%1$I.id'
    end;
    if p_sort = '$publishedAt' and not v_live then
      v_order := format('coalesce(%s, ''infinity'')', v_order);
    end if;
    return format(
      'select i.* from app_public.collection_item i%1$s and %2$s is not null%3$s order by %2$s %4$s, i.id %4$s limit %5$s offset %6$s',
      p_from, format(v_order, 'i'),
      case when p_after is null then '' else format(
        ' and (%1$s, i.id) %2$s (select %3$s, a.id from app_public.collection_item a where a.id = %4$L and a.collection_id = %5$L)',
        format(v_order, 'i'), v_compare, format(v_order, 'a'), p_after, p_collection.id) end,
      v_direction, p_limit, p_offset
    );
  end if;

  for v_arm in
    select * from jsonb_to_recordset(coalesce(p_arms, (
      select jsonb_agg(a) from app_private.collection_sort_arms(p_collection, p_published, p_sort, p_desc, p_after, null, true, true) as a
    ))) as a(branch integer, conditions text, sort_value text, ordering text)
  loop
    v_arms := v_arms || format(
      '(select %1$s as branch, %2$s as sort_value, s.item_id from app_private.collection_item_value s join app_public.collection_item i on i.id = s.item_id%3$s and %4$s order by %5$s limit %6$s)',
      v_arm.branch, v_arm.sort_value, p_from, v_arm.conditions, v_arm.ordering, p_limit + p_offset);
  end loop;
  if cardinality(v_arms) = 0 then
    return 'select i.* from app_public.collection_item i where false';
  end if;

  return format(
    'select i.* from (select page.branch, page.sort_value, page.item_id from (%1$s) as page order by page.branch %2$s, page.sort_value %2$s, page.item_id %2$s limit %3$s offset %4$s) as page join app_public.collection_item i on i.id = page.item_id order by page.branch %2$s, page.sort_value %2$s, page.item_id %2$s',
    array_to_string(v_arms, ' union all '), v_direction, p_limit, p_offset
  );
end;
$$;

comment on function app_private.collection_sort_sql(app_public.collection, boolean, text, text, boolean, uuid, integer, integer, jsonb) is 'Page query over `p_from` sorted by `p_sort`, continuing after item `p_after` or skipping `p_offset` items; field sorts read the arms of `collection_sort_arms` from `p_arms`, or build them without narrowing. Items without a value come last ascending, first descending.';


-- The planner underestimates filtered rows up to tenfold and sorts every match; this walks the arms in
-- index order (sorting off) with fenced lateral probes that stop early. 1M items, broad filter: 56 ms to 1.7 ms.
create or replace function app_private.collection_bounded_page(
  p_from text,
  p_desc boolean,
  p_limit integer,
  p_offset integer,
  p_arms jsonb,
  p_bounded boolean,
  out o_ids uuid[],
  out o_sparse boolean
)
language plpgsql stable set enable_sort = off as $$
declare
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_needed integer := p_limit + p_offset;
  v_bound integer := case when p_bounded then greatest(v_needed * 20, 1000) end;
  v_ids uuid[] := '{}';
  v_found uuid[];
  v_walk text;
  v_walked integer;
  v_arm record;
begin
  for v_arm in
    select * from jsonb_to_recordset(p_arms) as a(branch integer, conditions text, sort_value text, ordering text)
    order by case when p_desc then -a.branch else a.branch end
  loop
    v_walk := format('select s.item_id, %s as sort_value from app_private.collection_item_value s where %s order by %s%s',
      v_arm.sort_value, v_arm.conditions, v_arm.ordering, coalesce(' limit ' || v_bound, ''));
    execute format(
      'select coalesce(array_agg(page.item_id order by page.sort_value %1$s, page.item_id %1$s), ''{}''), %5$s from ('
      || 'select w.item_id, w.sort_value from (%2$s) w '
      || 'cross join lateral (select from app_public.collection_item i%3$s and i.id = w.item_id offset 0) as passes '
      || 'order by w.sort_value %1$s, w.item_id %1$s limit %4$s) page',
      v_direction, v_walk, p_from, v_needed - cardinality(v_ids),
      case when p_bounded then format('case when count(*) < %s then (select count(*) from (%s) w) end', v_needed - cardinality(v_ids), v_walk)
        else 'null::bigint' end
    ) into v_found, v_walked;
    v_ids := v_ids || v_found;
    exit when cardinality(v_ids) >= v_needed;
    if v_walked = v_bound then
      o_sparse := cardinality(v_found) * 300 < v_bound;
      return;
    end if;
  end loop;
  o_ids := v_ids;
end;
$$;

comment on function app_private.collection_bounded_page(text, boolean, integer, integer, jsonb, boolean) is 'The ids of a field-sorted page over `p_from` and the arms `p_arms` of `collection_sort_arms`; with `p_bounded` each arm examines only its first `(p_limit + p_offset) * 20` value rows (at least 1,000). `o_ids` is null when an arm stops there before the page is full; `o_sparse` then tells whether under one in 300 of those rows matched.';


-- Where the walk finds under one match in 300 rows, a page costs it a large share of the sort index, and the
-- planner keeps that walk: it prices a row of it far below a probe by item. 1M items, 1,170 matches: 490 ms to 13 ms.
create or replace function app_private.collection_matched_page(
  p_from text,
  p_desc boolean,
  p_limit integer,
  p_offset integer,
  p_arms jsonb
) returns uuid[]
language plpgsql stable as $$
declare
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_matches uuid[];
  v_rows text;
  v_ids uuid[];
begin
  execute format('select array(select i.id from app_public.collection_item i%s limit 2001)', p_from) into v_matches;
  if cardinality(v_matches) > 2000 then
    return null;
  end if;
  v_rows := (
    select string_agg(format(
      '(select %s as branch, %s as sort_value, s.item_id from unnest($1) as m(id) join app_private.collection_item_value s on s.item_id = m.id where %s)',
      a.branch, a.sort_value, a.conditions), ' union all ')
    from jsonb_to_recordset(p_arms) as a(branch integer, conditions text, sort_value text)
  );
  if v_rows is null then
    return '{}';
  end if;
  execute format(
    'select coalesce(array_agg(page.item_id order by page.branch %1$s, page.sort_value %1$s, page.item_id %1$s), ''{}'') from ('
    || 'select * from (%2$s) as matched order by matched.branch %1$s, matched.sort_value %1$s, matched.item_id %1$s limit %3$s) page',
    v_direction, v_rows, p_limit + p_offset
  ) into v_ids using v_matches;
  return v_ids;
end;
$$;

comment on function app_private.collection_matched_page(text, boolean, integer, integer, jsonb) is 'The ids of a field-sorted page over `p_from` and the arms `p_arms` of `collection_sort_arms`, from the matches themselves: up to 2,000 items of `p_from` with their value rows, sorted. Null when `p_from` matches more. For the filters `collection_bounded_page` reports as sparse.';


create or replace function app_private.collection_default_sort(p_collection app_public.collection) returns text
language sql immutable as $$
  select case
    when p_collection.parent_field is not null then '$tree'
    when p_collection.sortable then '$order'
    else '$id'
  end
$$;

comment on function app_private.collection_default_sort(app_public.collection) is 'Default sort: `$tree` in trees, `$order` in sortable collections, `$id` otherwise.';


create or replace function app_private.collection_read_problems(
  p_collection app_public.collection,
  p_published boolean,
  p_filter jsonb,
  p_sort text
) returns text[]
language plpgsql stable as $$
declare
  v_problems text[] := '{}';
  v_part record;
begin
  begin
    for v_part in select * from app_private.filter_parts(p_filter) loop
      begin
        perform app_private.collection_key_sql(p_collection, p_published, v_part.key, v_part.condition, v_part.branch = 0);
      exception when sqlstate 'BL013' then
        v_problems := v_problems || sqlerrm;
      end;
    end loop;
  exception when sqlstate 'BL013' then
    v_problems := v_problems || sqlerrm;
  end;
  if p_sort is not null then
    begin
      perform app_private.collection_sort_sql(p_collection, p_published, '', p_sort, false, null, 1, 0);
    exception when sqlstate 'BL013' then
      v_problems := v_problems || sqlerrm;
    end;
  end if;
  return v_problems;
end;
$$;

comment on function app_private.collection_read_problems(app_public.collection, boolean, jsonb, text) is 'Every `BL013` problem of a filter and sort: the shape of the filter, or each condition and the sort checked on their own.';


create or replace function app_public.collection_items(
  p_collection text,
  p_published boolean default false,
  p_filter jsonb default null,
  p_sort text default null,
  p_desc boolean default false,
  p_search text default null,
  p_after uuid default null,
  p_first integer default 50,
  p_offset integer default null
) returns setof app_public.collection_item
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off
rows 50 as $$
declare
  v_collection app_public.collection := app_private.readable_collection(p_collection, p_published);
  v_live boolean := p_published and v_collection.publishable;
  v_sort text := coalesce(p_sort, app_private.collection_default_sort(v_collection));
  v_limit integer := app_private.page_limit(p_first);
  v_offset integer := app_private.page_offset(p_after, p_offset);
  v_pushdown record;
  v_from text;
  v_arms jsonb;
  v_exact boolean;
  v_walk record;
  v_ids uuid[];
begin
  if p_search is not null and p_sort is null then
    return query execute format(
      'select i.* from (select i.id, ts_rank_cd(search.%1$I, app_private.prefix_search_query(%2$L)) as rank from app_public.collection_item i%3$s limit 5000) as ranked join app_public.collection_item i on i.id = ranked.id order by ranked.rank desc, ranked.id limit %4$s offset %5$s',
      case when v_live then 'published_search_text' else 'search_text' end,
      p_search,
      app_private.collection_items_from(v_collection, p_published, p_filter, p_search),
      v_limit, v_offset
    );
    return;
  end if;
  v_pushdown := app_private.collection_sort_pushdown(v_collection, p_published, p_filter, v_sort);
  v_from := app_private.collection_items_from(v_collection, p_published, v_pushdown.o_rest, p_search);
  if v_sort not like '$%' then
    v_arms := (
      select coalesce(jsonb_agg(a), '[]')
      from app_private.collection_sort_arms(v_collection, p_published, v_sort, p_desc, p_after,
        v_pushdown.o_test, v_pushdown.o_values, v_pushdown.o_empties) as a
    );
    v_exact := v_pushdown.o_rest is null and p_search is null;
    if v_exact or v_limit + v_offset <= 1000 then
      v_walk := app_private.collection_bounded_page(v_from, p_desc, v_limit, v_offset, v_arms, not v_exact);
      v_ids := case when v_walk.o_sparse
        then app_private.collection_matched_page(v_from, p_desc, v_limit, v_offset, v_arms)
        else v_walk.o_ids end;
      if v_ids is not null then
        return query
          select i.* from unnest(v_ids[v_offset + 1 : v_offset + v_limit]) with ordinality as page(id, n)
          join app_public.collection_item i on i.id = page.id
          order by page.n;
        return;
      end if;
    end if;
  end if;
  return query execute app_private.collection_sort_sql(
    v_collection, p_published, v_from, v_sort, p_desc, p_after, v_limit, v_offset, v_arms
  );
exception when sqlstate 'BL013' then
  perform app_private.refuse_read(sqlerrm, app_private.collection_read_problems(v_collection, p_published, p_filter, p_sort));
end;
$$;

comment on function app_public.collection_items(text, boolean, jsonb, text, boolean, text, uuid, integer, integer) is E'@behavior +queryField:resource:list -queryField:resource:connection -listPageArgs\nOne page of a collection''s draft items, or live items with `pPublished`. `pFilter` maps indexed fields, `$id`, `$createdAt`, `$updatedAt` and, in publishable collections, `$publishedAt` (when the live item last changed; never-published drafts have none) and `$status` (draft reads only: `draft`, `published` or `changed`) to a value or to a condition object: `eq`, `in` (up to 500 values), `gt`, `gte` and `lt`, `lte` test the same value; `ne` and `notIn` also match items without a value; `exists` tests for one, as `null` does for its absence; list fields match when one value fits, take `all` (every listed value present) and match `ne`/`notIn` when no value does; reference fields take `within` (an item or up to 50, and the items below them). `$or` (2 to 8 objects) and `$not` combine conditions one level deep, at most 16 in all; `$not` matches exactly the items its conditions do not. Trees add `$within` and `$notWithin` (an item or a list) and, with a slug field, `$slugPath` (e.g. `travel/islands`, slashes around it ignored). `pSort` takes an indexed single-valued field, `$id`, `$createdAt`, `$updatedAt`, `$publishedAt` (publishable collections; never-published drafts last ascending), `$order` (default when sortable) or `$tree` (depth-first, default for trees); `pAfter` continues after that item, `pOffset` instead skips up to 10,000 items. `pSearch` without a sort ranks the first 5,000 matches by relevance. At most 500 items per page.';


create or replace function app_public.collection_items_count(
  p_collection text,
  p_published boolean default false,
  p_filter jsonb default null,
  p_search text default null,
  p_cap integer default 10000
) returns integer
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_collection app_public.collection := app_private.readable_collection(p_collection, p_published);
begin
  return app_private.capped_count(
    ' from app_public.collection_item i' || app_private.collection_items_from(v_collection, p_published, p_filter, p_search),
    p_cap
  );
exception when sqlstate 'BL013' then
  perform app_private.refuse_read(sqlerrm, app_private.collection_read_problems(v_collection, p_published, p_filter, null));
end;
$$;

comment on function app_public.collection_items_count(text, boolean, jsonb, text, integer) is 'How many items `collectionItemsList` would match, counting up to `pCap` + 1; a result above `pCap` means "more than".';


create or replace function app_public.collection_item_count(p_collection app_public.collection) returns integer
language sql stable as $$
  select app_public.collection_items_count(p_collection.name, false, null, null, null)
$$;

comment on function app_public.collection_item_count(app_public.collection) is 'Draft item count up to 10,001; a result above 10,000 means "more than". Needs `content_read`.';

grant execute on function app_public.collection_item_count(app_public.collection) to ":DB_ROLE_USER";


create or replace function app_private.pick_keys(p_value jsonb, p_keys text[]) returns jsonb
language sql immutable as $$
  select p_value - array(select k from jsonb_object_keys(p_value) as k where k <> all (p_keys))
$$;

comment on function app_private.pick_keys(jsonb, text[]) is 'The object with only the given top-level keys.';

grant execute on function app_private.pick_keys(jsonb, text[]) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_draft_data(p_item app_public.collection_item, p_fields text[] default null) returns jsonb
language sql stable as $$
  select case when p_fields is null then p_item.data else app_private.pick_keys(p_item.data, p_fields) end
  where app_private.require_permission('content_read')
$$;

comment on function app_public.collection_item_draft_data(app_public.collection_item, text[]) is 'The draft data, with `pFields` only those top-level fields. Needs `content_read`.';

grant execute on function app_public.collection_item_draft_data(app_public.collection_item, text[]) to ":DB_ROLE_USER";


create or replace function app_public.deleted_collection_items(p_collection text)
returns setof app_public.collection_item
language sql stable as $$
  select i.*
  from app_public.collection_item i
  where i.collection_id = (select (app_private.readable_collection(p_collection, false)).id)
    and i.deleted_at is not null
  order by i.deleted_at desc, i.id desc
$$;

comment on function app_public.deleted_collection_items(text) is 'Deleted items of a collection, most recently deleted first, until purged. Needs `content_read`.';

grant execute on function app_public.deleted_collection_items(text) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_deleted_by_user(p_item app_public.collection_item)
returns app_public.user_profile
language sql stable as $$
  select up.* from app_public.user_profile up where up.id = p_item.deleted_by
$$;

comment on function app_public.collection_item_deleted_by_user(app_public.collection_item) is 'Who deleted the draft. Null while not deleted or once the user is gone.';

grant execute on function app_public.collection_item_deleted_by_user(app_public.collection_item) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_created_by_user(p_item app_public.collection_item)
returns app_public.user_profile
language sql stable as $$
  select up.* from app_public.user_profile up where up.id = p_item.created_by
$$;

comment on function app_public.collection_item_created_by_user(app_public.collection_item) is 'Who created the item; a machine client acting as itself appears with its own profile. Null once the user is gone.';

grant execute on function app_public.collection_item_created_by_user(app_public.collection_item) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_updated_by_user(p_item app_public.collection_item)
returns app_public.user_profile
language sql stable as $$
  select up.* from app_public.user_profile up where up.id = p_item.updated_by
$$;

comment on function app_public.collection_item_updated_by_user(app_public.collection_item) is 'Who last changed the item; a machine client acting as itself appears with its own profile. Null once the user is gone.';

grant execute on function app_public.collection_item_updated_by_user(app_public.collection_item) to ":DB_ROLE_USER";


create or replace function app_private.collection_title_field(p_collection_id uuid) returns text
language sql stable as $$
  select c.title_field
  from app_public.collection c
  where c.id = p_collection_id and app_private.require_permission('content_read')
$$;

comment on function app_private.collection_title_field(uuid) is 'The data key holding the titles of the collection''s items. Needs `content_read`.';

grant execute on function app_private.collection_title_field(uuid) to ":DB_ROLE_USER";


-- No FROM, so the planner inlines it and reads `data` of returned rows only; called with the whole row,
-- a by-id batch (a seq scan under RLS) detoasted every item: 250 ms for 18 usages among 28k items.
create or replace function app_public.collection_item_draft_title(p_item app_public.collection_item) returns text
language sql stable as $$
  select p_item.data ->> app_private.collection_title_field(p_item.collection_id)
$$;

comment on function app_public.collection_item_draft_title(app_public.collection_item) is 'The draft''s title field. Null when the draft has none. Needs `content_read`.';

grant execute on function app_public.collection_item_draft_title(app_public.collection_item) to ":DB_ROLE_USER";


-- Row-only, so the planner inlines it (a per-item collection lookup: 11 ms vs 0.8 ms per 500-item page).
create or replace function app_private.item_live_data(p_item app_public.collection_item, p_fields text[] default null) returns jsonb
language sql stable as $$
  select case
    when p_item.draft_is_live and p_item.deleted_at is not null then null
    when p_fields is not null then app_private.pick_keys(
      case when p_item.draft_is_live then p_item.data else p_item.published_data end, p_fields)
    when p_item.draft_is_live then p_item.data
    else p_item.published_data
  end
$$;

comment on function app_private.item_live_data(app_public.collection_item, text[]) is 'The live data of an item, without a permission check.';

grant execute on function app_private.item_live_data(app_public.collection_item, text[]) to ":DB_ROLE_USER";


-- Row level security already decided what a reader sees. A write returns its row without it, so only
-- a session that also writes pays for the lookup of public collections.
create or replace function app_public.collection_item_live_data(p_item app_public.collection_item, p_fields text[] default null) returns jsonb
language sql stable as $$
  select case
    when app_public.has_permission('content_read')
      or (app_public.has_permission('content_read_published') and (
        not app_public.has_permission('content_write')
        or p_item.collection_id = any (app_private.public_collection_ids(not p_item.draft_is_live))
      ))
    then app_private.item_live_data(p_item, p_fields)
  end
$$;

comment on function app_public.collection_item_live_data(app_public.collection_item, text[]) is 'The live data: the published data, or the draft without a publish flow; with `pFields` only those top-level fields. Null while nothing is live, and for a session that may not read the item.';

grant execute on function app_public.collection_item_live_data(app_public.collection_item, text[]) to ":DB_ROLE_USER";


create or replace function app_private.collection_path_ids(p_path ltree) returns uuid[]
language sql immutable parallel safe as $$
  select array(
    select replace(l.label, '_', '-')::uuid
    from unnest(string_to_array(p_path::text, '.')) with ordinality as l(label, position)
    order by l.position
  )
  where p_path is not null
$$;

comment on function app_private.collection_path_ids(ltree) is 'The item ids of a stored tree path, root first.';

grant execute on function app_private.collection_path_ids(ltree) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_tree_path(
  p_item app_public.collection_item,
  p_published boolean default false
) returns uuid[]
language sql stable as $$
  select case when p_published or app_private.require_permission('content_read') then
    app_private.collection_path_ids(
      case when p_published and not p_item.draft_is_live then p_item.published_path else p_item.path end
    )
  end
$$;

comment on function app_public.collection_item_tree_path(app_public.collection_item, boolean) is 'Ids from the root down to the item, in the draft tree (needs `content_read`) or with `pPublished` the live one, where an item with an offline live parent is a root. Null outside trees, for deleted items and while not live.';

grant execute on function app_public.collection_item_tree_path(app_public.collection_item, boolean) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_order_key(
  p_item app_public.collection_item,
  p_published boolean default false
) returns text
language sql stable as $$
  select case when p_published or app_private.require_permission('content_read') then
    case when p_published and not p_item.draft_is_live then p_item.published_order_index else p_item.order_index end
  end
$$;

comment on function app_public.collection_item_order_key(app_public.collection_item, boolean) is 'Fractional order key in a sortable collection; the draft one (needs `content_read`) or with `pPublished` the live one. Null outside sortable collections and while not live.';

grant execute on function app_public.collection_item_order_key(app_public.collection_item, boolean) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_slug_path(
  p_item app_public.collection_item,
  p_published boolean default false
) returns text
language sql stable as $$
  select case when p_published or app_private.require_permission('content_read') then
    case when p_published and not p_item.draft_is_live then p_item.published_slug_path else p_item.slug_path end
  end
$$;

comment on function app_public.collection_item_slug_path(app_public.collection_item, boolean) is 'Slugs from the root down to the item joined by `/`, unique per tree; in the draft tree (needs `content_read`) or with `pPublished` the live one. Null without a slug field, like `treePath`, when the item or an ancestor has no valid slug or another item holds the path, and below an item with an offline live parent.';

grant execute on function app_public.collection_item_slug_path(app_public.collection_item, boolean) to ":DB_ROLE_USER";
--! EndIncluded functions/collection-query.sql

--! Included functions/collection-refs.sql
create or replace function app_private.item_ref_targets(p_data jsonb)
returns table (kind app_public.reference_kind, target_id uuid)
language sql immutable as $$
  select t.kind, t.id::uuid
  from jsonb_path_query(
    p_data,
    'strict $.** ? (@."$asset" == true || @."$link" == true || @."$item" == true || @."type" == "asset")'
  ) m
  cross join lateral (
    select
      case
        when m ? '$link' then 'link'
        when m ? '$item' then 'item'
        else 'asset'
      end::app_public.reference_kind as kind,
      coalesce(m->>'id', m->'attrs'->>'id') as id
  ) t
  where pg_input_is_valid(t.id, 'uuid')
$$;

comment on function app_private.item_ref_targets(jsonb) is 'Targets of the `$asset`, `$link` and `$item` markers and richtext asset nodes in item data.';


-- The joins drop ids without a target row, so dangling content never fails a store.
create or replace function app_private.resolve_ref_targets(
  p_sources uuid[],
  p_kinds   app_public.reference_kind[],
  p_ids     uuid[]
) returns table (source_id uuid, kind app_public.reference_kind, asset_id uuid, document_id uuid, item_id uuid)
language sql stable as $$
  select distinct n.source_id, n.kind, a.id, d.id, i.id
  from unnest(p_sources, p_kinds, p_ids) n(source_id, kind, target_id)
  left join app_public.asset a on n.kind = 'asset' and a.id = n.target_id
  left join app_public.document d on n.kind in ('symbol', 'link') and d.id = n.target_id
  left join app_public.collection_item i on n.kind = 'item' and i.id = n.target_id
  where a.id is not null or d.id is not null or i.id is not null
$$;

comment on function app_private.resolve_ref_targets(uuid[], app_public.reference_kind[], uuid[]) is 'Existing targets of parallel source, kind and id arrays as `content_ref` target columns, once per source.';


create or replace function app_private.lock_ref_targets(
  p_kinds app_public.reference_kind[],
  p_ids   uuid[]
) returns void
language plpgsql volatile as $$
begin
  perform 1 from app_public.document d
  where d.id in (select n.id from unnest(p_kinds, p_ids) n(kind, id) where n.kind in ('symbol', 'link'))
  order by d.id
  for key share;
  perform 1 from app_public.collection_item i
  where i.id in (select n.id from unnest(p_kinds, p_ids) n(kind, id) where n.kind = 'item')
  order by i.id
  for key share;
end;
$$;

comment on function app_private.lock_ref_targets(app_public.reference_kind[], uuid[]) is 'Key-share locks the documents and items among parallel kind and id arrays, in id order. A purge of one then waits for the store that references it, so its cascade removes the new reference; a store that comes second no longer finds the target.';


create or replace function app_private.sync_item_refs(p_ids uuid[], p_live boolean default false) returns void
language plpgsql volatile set jit = off as $$
declare
  v_sources uuid[];
  v_kinds app_public.reference_kind[];
  v_targets uuid[];
begin
  select array_agg(i.id), array_agg(t.kind), array_agg(t.target_id)
  into v_sources, v_kinds, v_targets
  from app_public.collection_item i
  cross join lateral app_private.item_ref_targets(i.data) t
  where i.id = any (p_ids) and i.deleted_at is null;
  perform app_private.lock_ref_targets(v_kinds, v_targets);
  with next as (
    select r.* from app_private.resolve_ref_targets(v_sources, v_kinds, v_targets) r
  ),
  stale as (
    select r.id, r.in_published
    from app_public.content_ref r
    where r.source_item_id = any (p_ids) and r.in_draft
      and not exists (
        select 1 from next n
        where n.source_id = r.source_item_id and n.kind = r.kind
          and (n.asset_id, n.document_id, n.item_id) is not distinct from (r.asset_id, r.document_id, r.item_id)
      )
  ),
  gone as (
    delete from app_public.content_ref r
    using stale s where r.id = s.id and (p_live or not s.in_published)
  ),
  kept as (
    update app_public.content_ref r
    set in_draft = false
    from stale s where r.id = s.id and s.in_published and not p_live
  )
  insert into app_public.content_ref (source_item_id, kind, asset_id, document_id, item_id, in_draft, in_published)
  select n.source_id, n.kind, n.asset_id, n.document_id, n.item_id, true, p_live
  from next n
  on conflict on constraint content_ref_unique
    do update set in_draft = true, in_published = app_public.content_ref.in_published or excluded.in_published
    where not app_public.content_ref.in_draft or excluded.in_published > app_public.content_ref.in_published;
end;
$$;

comment on function app_private.sync_item_refs(uuid[], boolean) is 'Syncs the draft references of the given items with their draft data, writing only the difference; with `p_live` they are live too. Deleted drafts hold none.';


create or replace function app_private.set_item_refs_live(p_ids uuid[], p_live boolean) returns void
language sql volatile as $$
  delete from app_public.content_ref
  where source_item_id = any (p_ids) and not in_draft;

  update app_public.content_ref
  set in_published = p_live
  where source_item_id = any (p_ids) and in_published <> p_live;
$$;

comment on function app_private.set_item_refs_live(uuid[], boolean) is 'Makes the live references of the given items equal to their draft references, or with `p_live` off drops them.';


create or replace function app_public.collection_item_usages(p_item_ids uuid[])
returns setof app_public.content_ref
language sql stable security definer set search_path = pg_catalog, public as $$
  with target as materialized (
    select unnest(app_private.collection_delete_ids(p_item_ids)) as id
  )
  select ref.*
  from app_public.content_ref ref
  left join app_public.document_variant v on v.id = ref.variant_id
  left join app_public.document doc on doc.id = v.document_id
  left join app_public.collection_item src on src.id = ref.source_item_id
  where ref.item_id in (select t.id from target t)
    and app_private.require_permission('content_read')
    and (
      (doc.id is not null and doc.deleted_at is null)
      or (src.id is not null and src.deleted_at is null
        and not exists (select 1 from target t where t.id = src.id))
    )
  order by ref.variant_id, ref.source_item_id, ref.id
$$;

comment on function app_public.collection_item_usages(uuid[]) is 'References from documents and other items to the given items and to the items a delete would trash with them, ordered by referencing variant or item. Skips references among these items and from trashed documents or deleted items. Requires `content_read`.';

grant execute on function app_public.collection_item_usages(uuid[]) to ":DB_ROLE_USER";


create or replace function app_private.expand_jsonpath(p_path jsonb) returns jsonpath
language sql immutable parallel safe as $$
  select case when count(*) between 1 and 8 and bool_and(jsonb_typeof(segment.value) = 'string') then
    ('lax $' || string_agg('.' || segment.value::text || '[*]', '' order by segment.position) || ' ? (@."$item" == true)')::jsonpath
  end
  from jsonb_array_elements(case when jsonb_typeof(p_path) = 'array' then p_path else '[]' end)
    with ordinality as segment(value, position)
$$;

comment on function app_private.expand_jsonpath(jsonb) is 'The jsonpath reaching the item references along `p_path`, 1 to 8 field names through objects, lists and union branches such as `["sections", "author"]`; null for anything else.';

grant execute on function app_private.expand_jsonpath(jsonb) to ":DB_ROLE_USER";


-- Marker ids pass an offset 0 subquery so they compare as leakproof values and hit the primary
-- key under RLS (500 posts at 100k items: 10 s -> 15 ms). Unrolled levels keep the body inlinable.
-- 100k posts, 50-item page (jit off): one hop 3.3 ms, two hops 3.9 ms.
create or replace function app_public.collection_item_referenced_items(
  p_item app_public.collection_item,
  p_expand jsonb,
  p_published boolean default false
) returns setof app_public.collection_item
language sql stable rows 8 as $$
  with entry1 as (
    select e.value as entry, e.position::integer as position, app_private.expand_jsonpath(e.value -> 'path') as jp
    from jsonb_array_elements(case when jsonb_typeof(p_expand) = 'array' then p_expand else '[]' end)
      with ordinality as e(value, position)
    where e.position <= 16
  ),
  entry2 as (
    select p.position as parent, e.value as entry, e.position::integer as position, app_private.expand_jsonpath(e.value -> 'path') as jp
    from entry1 p
    cross join lateral jsonb_array_elements(case when jsonb_typeof(p.entry -> 'expand') = 'array' then p.entry -> 'expand' else '[]' end)
      with ordinality as e(value, position)
    where e.position <= 16
  ),
  entry3 as (
    select p.parent as grandparent, p.position as parent, e.value as entry, e.position::integer as position,
      app_private.expand_jsonpath(e.value -> 'path') as jp
    from entry2 p
    cross join lateral jsonb_array_elements(case when jsonb_typeof(p.entry -> 'expand') = 'array' then p.entry -> 'expand' else '[]' end)
      with ordinality as e(value, position)
    where e.position <= 16
  ),
  level1 as (
    select t as item, p.position as e1, p.entry -> 'fields' as fields, array[p.position, m.position] as ord
    from entry1 p
    cross join lateral jsonb_path_query(
      case
        when p_published then app_private.item_live_data(p_item)
        when (select app_private.require_permission('content_read')) then p_item.data
      end,
      p.jp
    ) with ordinality as m(marker, position)
    cross join lateral (
      select
        case when pg_input_is_valid(m.marker ->> 'id', 'uuid') then (m.marker ->> 'id')::uuid end as id,
        m.marker ->> 'collection' as collection
      offset 0
    ) r
    join app_public.collection_item t on t.id = r.id
    join app_public.collection c on c.id = t.collection_id and c.name = r.collection
    where m.position <= 500
      and case when p_published
        then app_private.item_live_data(t) is not null
        else t.deleted_at is null
      end
    order by ord
    limit 500
  ),
  level2 as (
    select t as item, s.e1, p.position as e2, p.entry -> 'fields' as fields, s.ord || array[p.position, m.position] as ord
    from level1 s
    join entry2 p on p.parent = s.e1
    cross join lateral jsonb_path_query(
      case when p_published then app_private.item_live_data(s.item) else (s.item).data end,
      p.jp
    ) with ordinality as m(marker, position)
    cross join lateral (
      select
        case when pg_input_is_valid(m.marker ->> 'id', 'uuid') then (m.marker ->> 'id')::uuid end as id,
        m.marker ->> 'collection' as collection
      offset 0
    ) r
    join app_public.collection_item t on t.id = r.id
    join app_public.collection c on c.id = t.collection_id and c.name = r.collection
    where m.position <= 500
      and case when p_published
        then app_private.item_live_data(t) is not null
        else t.deleted_at is null
      end
    order by ord
    limit 500
  ),
  level3 as (
    select t as item, p.entry -> 'fields' as fields, s.ord || array[p.position, m.position] as ord
    from level2 s
    join entry3 p on p.grandparent = s.e1 and p.parent = s.e2
    cross join lateral jsonb_path_query(
      case when p_published then app_private.item_live_data(s.item) else (s.item).data end,
      p.jp
    ) with ordinality as m(marker, position)
    cross join lateral (
      select
        case when pg_input_is_valid(m.marker ->> 'id', 'uuid') then (m.marker ->> 'id')::uuid end as id,
        m.marker ->> 'collection' as collection
      offset 0
    ) r
    join app_public.collection_item t on t.id = r.id
    join app_public.collection c on c.id = t.collection_id and c.name = r.collection
    where m.position <= 500
      and case when p_published
        then app_private.item_live_data(t) is not null
        else t.deleted_at is null
      end
    order by ord
    limit 500
  ),
  reached as (
    select item, ord, fields from level1
    union all select item, ord, fields from level2
    union all select item, ord, fields from level3
  ),
  firsts as (
    select distinct on ((r.item).id) r.item, r.ord
    from reached r
    order by (r.item).id, cardinality(r.ord), r.ord
  ),
  projected as (
    select (r.item).id as id,
      case when bool_or(jsonb_typeof(r.fields) is distinct from 'array') then null
        else coalesce(array_agg(distinct f.field) filter (where f.field is not null), '{}')
      end as fields
    from reached r
    left join lateral jsonb_array_elements_text(case when jsonb_typeof(r.fields) = 'array' then r.fields end) as f(field) on true
    group by (r.item).id
  )
  select shown.*
  from firsts f
  join projected p on p.id = (f.item).id
  cross join lateral jsonb_populate_record(f.item, case when p.fields is null then '{}'::jsonb else jsonb_build_object(
    'data', app_private.pick_keys((f.item).data, p.fields),
    'published_data', app_private.pick_keys((f.item).published_data, p.fields)
  ) end) as shown
  order by cardinality(f.ord), f.ord
$$;

comment on function app_public.collection_item_referenced_items(app_public.collection_item, jsonb, boolean) is E'@behavior +typeField:resource:list -typeField:resource:connection -listPageArgs\nItems the references along `pExpand` point at. `pExpand` lists entries `{ path, fields, expand }`: `path` holds 1 to 8 field names leading to item references through objects, lists and union branches (e.g. `["sections", "author"]`), `fields` the top-level fields to read from the items reached (null for all), `expand` the entries continuing from those items, three levels and 16 entries per level at most. Each item comes once, first level in entry and list order, deeper levels after, with the top-level fields of every entry that reached it, all of them when one entry names none; each level and entry reads at most 500. With `pPublished` live data to live items, otherwise draft to non-deleted items (needs `content_read`). Unreadable items are left out with everything below them.';

grant execute on function app_public.collection_item_referenced_items(app_public.collection_item, jsonb, boolean) to ":DB_ROLE_USER";


-- Path ids pass an offset 0 subquery like the markers above, decoded inline since
-- `collection_path_ids` blocks inlining (4.3 ms). 500 items four deep: 3.3 ms; `parent.parent.parent` 6.8 ms.
create or replace function app_public.collection_item_ancestors(
  p_item app_public.collection_item,
  p_published boolean default false
) returns setof app_public.collection_item
language sql stable rows 4 as $$
  select t.*
  from (
    select replace(l.label, '_', '-')::uuid as id, l.position
    from unnest(string_to_array(case
      when p_published and not p_item.draft_is_live then p_item.published_path
      else p_item.path
    end::text, '.')) with ordinality as l(label, position)
    offset 0
  ) a
  join app_public.collection_item t on t.id = a.id
  where t.id <> p_item.id and (p_published or (select app_private.require_permission('content_read')))
  order by a.position
$$;

comment on function app_public.collection_item_ancestors(app_public.collection_item, boolean) is E'@behavior +typeField:resource:list -typeField:resource:connection -listPageArgs\nAncestors in the draft tree (needs `content_read`) or with `pPublished` the live one, root first. Empty for roots and outside trees; unreadable items are left out.';

grant execute on function app_public.collection_item_ancestors(app_public.collection_item, boolean) to ":DB_ROLE_USER";


create or replace function app_private.collection_referrers_page_sql(
  p_collection app_public.collection,
  p_live boolean,
  p_field app_private.index_field,
  p_reference text,
  p_sort text,
  p_desc boolean,
  p_first integer
) returns text
language plpgsql stable as $$
declare
  v_value record := app_private.value_sql('app_private.collection_item_value', 'item_id = i.id', p_field, p_live, 'f' || p_field.id, format('%I.ref_value %s', 'f' || p_field.id, p_reference));
begin
  return app_private.collection_sort_sql(
    p_collection, p_live,
    coalesce(v_value.o_join, '') || app_private.collection_items_from(p_collection, p_live, null, null)
      || coalesce(' and ' || v_value.o_condition, ''),
    coalesce(p_sort, app_private.collection_default_sort(p_collection)), coalesce(p_desc, false),
    null, least(greatest(coalesce(p_first, 10), 1), 50), 0, null);
end;
$$;

comment on function app_private.collection_referrers_page_sql(app_public.collection, boolean, app_private.index_field, text, text, boolean, integer) is 'SQL for one page of `p_collection` items whose reference field `p_field` matches the comparison `p_reference` (e.g. `= t.target`), sorted like `collection_items`; `p_first` up to 50, default 10.';


-- One statement per read for all targets. Subtrees up to 200 items drive the value index with
-- their ids; larger ones walk the sort order and test membership.
-- 100k posts, 50 categories, four reads (two subtrees): 38 ms (100-item subtrees), 83 ms (1k); per-call 143/537 ms.
create or replace function app_private.collection_referrer_ids(
  p_collection text,
  p_field text,
  p_within boolean,
  p_targets uuid[],
  p_published boolean,
  p_sort text,
  p_desc boolean,
  p_first integer
) returns table (target_id uuid, item_id uuid)
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_collection app_public.collection := app_private.readable_collection(p_collection, p_published);
  v_live boolean := p_published and v_collection.publishable;
  v_field app_private.index_field := app_private.indexed_field(v_collection.id, p_field);
  v_page text := 'select t.target, page.id, page.k from unnest(%s::uuid[]) t(target)
    cross join lateral (select p.id, row_number() over () as k from (%s) p) page';
  v_target app_public.collection;
  v_range text;
  v_small uuid[] := p_targets;
  v_large uuid[];
  v_probe text := '= t.target';
begin
  if v_field.kind <> 'uuid' then
    raise exception 'Field % holds no references', p_field using errcode = 'BL013';
  end if;
  if coalesce(cardinality(p_targets), 0) = 0 then
    return;
  end if;
  if p_within then
    select c.* into v_target
    from app_public.collection_item i
    join app_public.collection c on c.id = i.collection_id
    where i.id = p_targets[1];
    if v_target.id is null then
      return;
    end if;
    perform app_private.readable_tree(v_target.id, p_published);
    v_range := format(
      'select a.id from app_public.collection_item anchor join app_public.collection_item a on %s where anchor.id = t.target',
      app_private.collection_range_sql('a', p_published and v_target.publishable, 'anchor.collection_id',
        format('anchor.%I', app_private.collection_sort_path_column(p_published and v_target.publishable))));
    execute format(
      'select array_agg(t.target) filter (where s.size <= 200), array_agg(t.target) filter (where s.size > 200)
       from unnest($1::uuid[]) t(target) cross join lateral (select count(*) as size from (%s limit 201) x) s',
      v_range)
      into v_small, v_large using p_targets;
    v_probe := format('= any (array(%s))', v_range);
  end if;
  return query execute format(
    'select r.target, r.id from (%s) r order by array_position($3, r.target), r.k',
    array_to_string(array_remove(array[
      case when v_small is not null then format(v_page, '$1',
        app_private.collection_referrers_page_sql(v_collection, v_live, v_field, v_probe, p_sort, p_desc, p_first)) end,
      case when v_large is not null then format(v_page, '$2',
        app_private.collection_referrers_page_sql(v_collection, v_live, v_field, format('in (%s)', v_range), p_sort, p_desc, p_first)) end
    ], null), ' union all '))
    using v_small, v_large, p_targets;
end;
$$;

comment on function app_private.collection_referrer_ids(text, text, boolean, uuid[], boolean, text, boolean, integer) is 'Per target, ids of `p_collection` items whose indexed reference field `p_field` points at it or, with `p_within`, into its subtree; sorted like `collection_items`, at most `p_first` (up to 50). Raises on unreadable collections, unindexed fields or `p_within` targets outside a tree.';

grant execute on function app_private.collection_referrer_ids(text, text, boolean, uuid[], boolean, text, boolean, integer) to ":DB_ROLE_USER";


create or replace function app_public.publish_reference_warnings(
  p_publish_id uuid,
  p_op_ids uuid[] default null,
  p_exclude_op_ids uuid[] default null
) returns setof app_public.content_ref
language sql stable security definer set search_path = pg_catalog, public as $$
  with selected as (
    select po.tree, po.operation, po.target_id, po.document_ref
    from app_public.publish_operation po
    where po.publish_id = p_publish_id and po.status = 'pending'
      and app_private.publish_op_selected(po.id, p_op_ids, p_exclude_op_ids)
      and app_private.require_permission('publish_read')
  ),
  made_live as (
    select ref.*
    from selected s
    join app_public.content_ref ref
      on s.operation = 'publish_content' and ref.in_draft and ref.kind in ('item', 'link', 'symbol')
      and (ref.variant_id = s.target_id or ref.source_item_id = s.target_id)
  ),
  item_ops as (
    select target_id, bool_or(operation <> 'publish_content') as offline
    from selected
    where tree = 'collection' and operation in ('publish_content', 'unpublish', 'delete')
    group by target_id
  ),
  documents as (
    select d.document_id,
      not exists (
        select 1 from selected t where t.operation = 'delete' and t.document_ref = d.document_id
      )
      and exists (
        select 1 from app_public.document_variant v
        where v.document_id = d.document_id
          and (
            exists (select 1 from selected t where t.operation = 'publish_content' and t.target_id = v.id)
            or (v.published_data is not null
              and not exists (select 1 from selected t where t.operation = 'unpublish' and t.target_id = v.id))
          )
      ) as live,
      exists (select 1 from app_public.published_tree pt where pt.document_id = d.document_id)
      or exists (
        select 1 from selected t
        where t.tree = 'document' and t.operation = 'add' and t.document_ref = d.document_id
      ) as reachable
    from (select distinct document_id from made_live where kind in ('link', 'symbol')) d
  )
  select r.*
  from (
    select ref.*
    from made_live ref
    join app_public.collection_item target on target.id = ref.item_id
    left join item_ops o on o.target_id = target.id
    where coalesce(o.offline, app_private.item_live_data(target) is null)
    union all
    select ref.*
    from made_live ref
    join documents d on d.document_id = ref.document_id
    where not (d.live and (ref.kind = 'symbol' or d.reachable))
  ) r
  order by r.variant_id, r.source_item_id, r.id
$$;

comment on function app_public.publish_reference_warnings(uuid, uuid[], uuid[]) is 'References from content the publish makes live to content not live after it: collection items, unpublished or unreachable linked pages, and symbols without published content. Takes the selection of `submitPublish`. Requires `publish_read`.';

grant execute on function app_public.publish_reference_warnings(uuid, uuid[], uuid[]) to ":DB_ROLE_USER";


create or replace function app_public.collections_publishing_assets(p_asset_ids uuid[])
returns setof app_public.collection
language sql stable as $$
  select c.*
  from app_public.collection c
  where exists (
    select 1
    from app_public.collection_item i
    join app_public.content_ref r on r.source_item_id = i.id
    where i.collection_id = c.id and r.in_published and r.asset_id = any (p_asset_ids)
  )
$$;

comment on function app_public.collections_publishing_assets(uuid[]) is 'Collections whose live items place any of the given assets, for cache invalidation.';
--! EndIncluded functions/collection-refs.sql

--! split: 33-collection-history.sql
create table app_public.collection_item_history (
  id            uuid primary key not null default uuidv7(),
  item_id       uuid not null references app_public.collection_item(id) on delete cascade,
  publish_id    uuid not null,
  action        app_public.publish_history_action not null,
  data          jsonb,
  created_by    text references app_auth."user"(id) on delete set null,
  published_by  text references app_auth."user"(id) on delete set null,
  created_at    timestamptz not null default now()
);

alter table app_public.collection_item_history alter column data set compression lz4;

create index collection_item_history_item_idx on app_public.collection_item_history (item_id, created_at desc, id desc);
create index collection_item_history_publish_idx on app_public.collection_item_history (publish_id);
create index collection_item_history_created_by_idx on app_public.collection_item_history (created_by) where created_by is not null;
create index collection_item_history_published_by_idx on app_public.collection_item_history (published_by) where published_by is not null;

comment on table app_public.collection_item_history is E'@behavior -query:resource:list -query:resource:connection\nThe live versions of a publishable collection item: one entry per applied publish, unpublish or deletion. Read through `CollectionItem.histories`; needs `content_read`.';
comment on constraint collection_item_history_item_id_fkey on app_public.collection_item_history is E'@foreignFieldName histories\n@behavior -manyRelation:resource:list';
comment on column app_public.collection_item_history.publish_id is 'The publish that produced this entry.';
comment on column app_public.collection_item_history.action is '`publish` when the entry made data live, `unpublish` when it took the item offline, including a published deletion.';
comment on column app_public.collection_item_history.data is 'The data that went live. Null for `unpublish` entries.';
comment on column app_public.collection_item_history.created_by is E'@behavior -attribute:select\nThe user who made the change this entry published. Null once the user was deleted. Read through `createdByUser`.';
comment on column app_public.collection_item_history.published_by is E'@behavior -attribute:select\nThe user who submitted the publish. Null once the user was deleted. Read through `publishedByUser`.';

alter table app_public.collection_item_history enable row level security;

create policy collection_item_history_select on app_public.collection_item_history
  for select using ((select app_public.has_permission('content_read')));

grant select on app_public.collection_item_history to ":DB_ROLE_USER";

--! Included functions/collection-history.sql
create or replace function app_public.collection_item_history_previous(h app_public.collection_item_history)
returns app_public.collection_item_history stable
begin atomic
  select p.* from app_public.collection_item_history p
  where p.item_id = h.item_id and p.action = 'publish' and (p.created_at, p.id) < (h.created_at, h.id)
  order by p.created_at desc, p.id desc limit 1;
end;

comment on function app_public.collection_item_history_previous(app_public.collection_item_history) is 'The publish entry of the same item right before this one, for comparing versions. Null for the first published version.';

grant execute on function app_public.collection_item_history_previous(app_public.collection_item_history) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_history_created_by_user(h app_public.collection_item_history)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = h.created_by;
end;

comment on function app_public.collection_item_history_created_by_user(app_public.collection_item_history) is 'The user who made the change this entry published. Null once the user is gone.';

grant execute on function app_public.collection_item_history_created_by_user(app_public.collection_item_history) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_history_published_by_user(h app_public.collection_item_history)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = h.published_by;
end;

comment on function app_public.collection_item_history_published_by_user(app_public.collection_item_history) is 'The user who submitted the publish. Null once the user is gone.';

grant execute on function app_public.collection_item_history_published_by_user(app_public.collection_item_history) to ":DB_ROLE_USER";


-- 25k-item publish: the collection pass took 10.2 s, 10.7 s with the history rows.
create or replace function app_private.record_collection_item_history(p_publish_id uuid, p_op_ids uuid[])
returns void
language sql volatile as $$
  insert into app_public.collection_item_history (item_id, publish_id, action, data, created_by, published_by)
  select i.id, p_publish_id,
         case po.operation when 'publish_content' then 'publish' else 'unpublish' end::app_public.publish_history_action,
         case po.operation when 'publish_content' then i.published_data end,
         po.created_by, po.applied_by
  from app_public.publish_operation po
  join app_public.collection_item i on i.id = po.target_id
  where po.id = any (p_op_ids)
  order by po.operation = 'publish_content', po.id
$$;

comment on function app_private.record_collection_item_history(uuid, uuid[]) is 'Adds a history entry for each applied operation `p_op_ids`, after the items went live or offline.';
--! EndIncluded functions/collection-history.sql

--! split: 34-document-reads.sql
create view app_private.document_node with (security_invoker = true) as
  select true as live, t.id, t.parent_id, t.document_id, t.path, t.slug_path, t.order_index, t.sort_path,
         t.name, t.type, t.node_type
  from app_public.published_tree t
  union all
  select false, t.id, t.parent_id, t.document_id, t.path, t.slug_path, t.order_index, t.sort_path,
         t.name, t.type, t.node_type
  from app_public.document_tree t;

comment on view app_private.document_node is 'Nodes of the live (`live`) and the draft page tree in one relation. Filtering on `live` prunes the other branch, so per-tree indexes stay in use.';

grant select on app_private.document_node to ":DB_ROLE_USER";

-- `$name` pages walk these instead of sorting every page (57k pages: 90 ms to 1.4 ms).
create index published_tree_name_idx on app_public.published_tree (name, document_id) where node_type = 'document';
create index document_tree_name_idx on app_public.document_tree (name, document_id) where node_type = 'document';


create type app_public.document_item_variant as (
  id           uuid,
  display_name text,
  start_at     timestamptz,
  end_at       timestamptz
);

comment on type app_public.document_item_variant is 'The variant a document item shows.';
comment on column app_public.document_item_variant.id is E'@notNull';
comment on column app_public.document_item_variant.display_name is E'@notNull';
comment on column app_public.document_item_variant.start_at is 'When its window opens. Null for always.';
comment on column app_public.document_item_variant.end_at is 'When its window closes. Null for never.';


create type app_public.document_item as (
  id           uuid,
  type         text,
  name         text,
  slug_path    text,
  tree_path    uuid[],
  parent_id    uuid,
  variant      app_public.document_item_variant,
  status       app_public.document_status,
  data         jsonb,
  published_at timestamptz,
  created_at   timestamptz,
  updated_at   timestamptz,
  live         boolean,
  context      app_public.document_variant_context,
  fields       text[]
);

comment on type app_public.document_item is 'A page as document reads list it: its place in the page tree and the variant the read shows, with that variant''s meta fields.';
comment on column app_public.document_item.id is E'@notNull\nThe document id, as page links store it.';
comment on column app_public.document_item.type is 'The document type. Null when no document type registry is configured.';
comment on column app_public.document_item.name is E'@notNull';
comment on column app_public.document_item.slug_path is E'@notNull\nSlugs from the top down to the page joined by `/`, e.g. `about/team`; empty for the homepage.';
comment on column app_public.document_item.tree_path is E'@notNull\nDocument ids from the topmost page down to this one; folders are skipped.';
comment on column app_public.document_item.parent_id is 'The nearest page above. Null at the top level; folders are skipped.';
comment on column app_public.document_item.variant is E'@notNull';
comment on column app_public.document_item.status is E'@notNull\nThe status of the variant shown.';
comment on column app_public.document_item.data is 'The meta fields of the variant shown, live or draft, narrowed to the fields the read names. Null before the variant''s first save.';
comment on column app_public.document_item.published_at is 'When the variant shown was last published. Null for never-published drafts.';
comment on column app_public.document_item.created_at is E'@notNull\nWhen the document was created.';
comment on column app_public.document_item.updated_at is E'@notNull\nThe last draft write of the variant shown.';
comment on column app_public.document_item.live is E'@behavior -attribute:select';
comment on column app_public.document_item.context is E'@behavior -attribute:select';
comment on column app_public.document_item.fields is E'@behavior -attribute:select';

--! Included functions/document-reads.sql
create or replace function app_private.document_ids(p_key text, p_ids jsonb) returns uuid[]
language plpgsql immutable as $$
begin
  if jsonb_typeof(p_ids) is distinct from 'array' or jsonb_array_length(p_ids) not between 1 and 500 or exists (
    select from jsonb_array_elements(p_ids) as e where not pg_input_is_valid(e #>> '{}', 'uuid') or jsonb_typeof(e) <> 'string'
  ) then
    raise exception '% takes 1 to 500 document ids', p_key using errcode = 'BL013';
  end if;
  return array(select (e #>> '{}')::uuid from jsonb_array_elements(p_ids) as e);
end;
$$;

comment on function app_private.document_ids(text, jsonb) is 'A JSON list of 1 to 500 document ids; raises `BL013` for anything else.';


create or replace function app_private.document_parent_ids(p_condition jsonb) returns jsonb
language sql immutable as $$
  select case
    when jsonb_typeof(p_condition) = 'string' then jsonb_build_array(p_condition)
    when jsonb_typeof(p_condition) is distinct from 'object' then null
    when p_condition - 'eq' = '{}' then jsonb_build_array(p_condition -> 'eq')
    when p_condition - 'in' = '{}' then p_condition -> 'in'
  end
$$;

comment on function app_private.document_parent_ids(jsonb) is 'The document ids a `$parent` condition names as a JSON list: an id, `eq` or `in`; null for any other shape.';


create or replace function app_private.document_parent_sql(p_live boolean, p_condition jsonb) returns text
language plpgsql stable as $$
declare
  v_ids jsonb := app_private.document_parent_ids(p_condition);
  v_nodes uuid[];
begin
  if jsonb_typeof(p_condition) = 'null' then
    select array_agg(p.id) into v_nodes from app_private.document_node p where p.live = p_live and p.node_type = 'folder';
    return case when v_nodes is null then 't.parent_id is null'
      else format('(t.parent_id is null or t.parent_id = any (%L::uuid[]))', v_nodes) end;
  end if;
  if v_ids is null then
    raise exception '$parent takes a document id, null, eq or in' using errcode = 'BL013';
  end if;
  select array_agg(p.id) into v_nodes
  from app_private.document_node p
  where p.live = p_live and p.document_id = any (app_private.document_ids('$parent', v_ids));
  return case
    when v_nodes is null then 'false'
    when cardinality(v_nodes) = 1 then format('t.parent_id = %L', v_nodes[1])
    else format('t.parent_id = any (%L::uuid[])', v_nodes)
  end;
end;
$$;

comment on function app_private.document_parent_sql(boolean, jsonb) is 'SQL testing that node `t` sits directly below one of the documents `p_condition` names or, for null, at the top level, where folders are transparent. Parents and folders are looked up first, so the planner sees their node ids.';


create or replace function app_private.document_subtrees_sql(p_live boolean, p_key text, p_anchors jsonb) returns text
language plpgsql stable as $$
declare
  v_anchors jsonb := case when jsonb_typeof(p_anchors) = 'array' then p_anchors else jsonb_build_array(p_anchors) end;
  v_tests text;
begin
  if jsonb_array_length(v_anchors) > 50 then
    raise exception '% takes 1 to 50 documents', p_key using errcode = 'BL013';
  end if;
  select string_agg(app_private.sort_path_range_sql('t.sort_path', quote_literal(n.sort_path)), ' or ')
  into v_tests
  from app_private.document_node n
  where n.live = p_live and n.document_id = any (app_private.document_ids(p_key, v_anchors));
  return coalesce('(' || v_tests || ')', 'false');
end;
$$;

comment on function app_private.document_subtrees_sql(boolean, text, jsonb) is 'SQL selecting nodes `t` at or below document `p_anchors`, or below any of a list of up to 50, in the draft or with `p_live` the live tree; `false` when none of them is in that tree.';


create or replace function app_private.document_filter_type(p_filter jsonb) returns text
language sql immutable as $$
  select case
    when jsonb_typeof(p_filter -> '$type') = 'string' then p_filter ->> '$type'
    when jsonb_typeof(p_filter #> '{$type,eq}') = 'string' then p_filter #>> '{$type,eq}'
    when jsonb_typeof(p_filter #> '{$type,in}') = 'array' and jsonb_array_length(p_filter #> '{$type,in}') = 1
      then p_filter #>> '{$type,in,0}'
  end
$$;

comment on function app_private.document_filter_type(jsonb) is 'The one document type a filter names at its top level, as a value, `eq` or a one-element `in`; null otherwise.';


create or replace function app_private.document_meta_field(p_type text, p_key text) returns app_private.index_field
language plpgsql stable as $$
declare
  v_field app_private.index_field;
begin
  if p_type is null then
    raise exception 'Meta field % needs a single $type', p_key using errcode = 'BL013';
  end if;
  select * into v_field from app_private.index_field
  where document_type = p_type and key = p_key and retired_at is null;
  if not found then
    raise exception 'Meta field % of type % is not indexed', p_key, p_type using errcode = 'BL013';
  end if;
  return v_field;
end;
$$;

comment on function app_private.document_meta_field(text, text) is 'The active indexed meta field `p_key` of document type `p_type`; raises `BL013` without a type or when the type does not index it.';


-- Value conditions also narrow the documents through the value index, so selective values drive the scan
-- (57k pages, 30 of 23k posts in a category: listing 15 -> 2 ms, by date 76 -> 4 ms, count 47 -> 1 ms; 5.8k: count 56 -> 25 ms).
create or replace function app_private.document_meta_key_sql(
  p_live boolean,
  p_type text,
  p_key text,
  p_condition jsonb,
  p_sort text,
  out o_join text,
  out o_test text
)
language plpgsql stable as $$
declare
  v_field app_private.index_field := app_private.document_meta_field(p_type, p_key);
  v_alias text := 'm' || v_field.id;
  v_test record;
begin
  if v_field.multiple then
    o_test := app_private.list_field_sql('app_private.document_variant_value', 'variant_id = v.id', v_field,
      p_live, p_live, p_condition, v_alias);
    return;
  end if;
  if p_key = p_sort then
    o_test := (app_private.field_value_test(v_field, p_live, p_condition, 's')).o_test;
    return;
  end if;
  v_test := app_private.field_value_test(v_field, p_live, p_condition, v_alias);
  o_join := format(' left join app_private.document_variant_value %1$I on %1$I.variant_id = v.id and %2$s',
    v_alias, app_private.value_row_sql(v_field, p_live, v_alias));
  o_test := v_test.o_test || case when v_test.o_ops <@ '{some,exists}' then format(
    ' and t.document_id in (select pv.document_id from app_private.document_variant_value pm'
    || ' join app_public.document_variant pv on pv.id = pm.variant_id where %s and %s)',
    app_private.value_row_sql(v_field, p_live, 'pm'),
    (app_private.field_value_test(v_field, p_live, p_condition, 'pm')).o_test) else '' end;
end;
$$;

comment on function app_private.document_meta_key_sql(boolean, text, text, jsonb, text) is 'A test on indexed meta field `p_key` of the variant `v`, with the left join of its value row (alias `m<field id>`) for single-valued fields, or on the sort value row `s` when the read sorts by it; variants without rows count as having no value.';


create or replace function app_private.document_key_sql(
  p_live boolean,
  p_type text,
  p_key text,
  p_condition jsonb,
  p_sort text,
  out o_join text,
  out o_test text
)
language plpgsql stable as $$
begin
  if p_key not like '$%' then
    select * into o_join, o_test from app_private.document_meta_key_sql(p_live, p_type, p_key, p_condition, p_sort);
    return;
  end if;
  o_test := case p_key
    when '$id' then app_private.filter_condition_sql(p_key, 'uuid', p_condition, 't.document_id')
    when '$type' then app_private.filter_condition_sql(p_key, 'text', p_condition, 't.type', 't.type is null')
    when '$slugPath' then app_private.filter_condition_sql(p_key, 'path', p_condition, 't.slug_path')
    when '$parent' then app_private.document_parent_sql(p_live, p_condition)
    when '$within' then app_private.document_subtrees_sql(p_live, p_key, p_condition)
    when '$notWithin' then format('(%s) is not true', app_private.document_subtrees_sql(p_live, p_key, p_condition))
    when '$createdAt' then app_private.filter_condition_sql(p_key, 'time', p_condition, 'd.created_at')
    when '$updatedAt' then app_private.filter_condition_sql(p_key, 'time', p_condition, 'v.updated_at')
    when '$publishedAt' then app_private.filter_condition_sql(p_key, 'time', p_condition, 'v.published_at', 'v.published_at is null')
  end;
  if o_test is null then
    raise exception 'Documents have no filter key %', p_key using errcode = 'BL013';
  end if;
end;
$$;

comment on function app_private.document_key_sql(boolean, text, text, jsonb, text) is 'A join and a test over node `t`, its variant `v` and document `d` for one filter key, as `documentItemsList` documents them; meta keys need the single type `p_type`, and the meta sort key `p_sort` tests its sort value row.';


create or replace function app_private.document_pick_sql(
  p_live boolean,
  p_context app_public.document_variant_context
) returns text
language sql immutable as $$
  select format('app_private.document_variant_pick(t.document_id, %L, %L::timestamptz, %L::uuid[])',
    p_live, (p_context).at, (p_context).variants)
$$;

comment on function app_private.document_pick_sql(boolean, app_public.document_variant_context) is 'SQL of the variant pick of node `t` for a read''s tree and context.';


create or replace function app_private.document_items_where(
  p_live boolean,
  p_filter jsonb,
  p_sort text,
  p_type text,
  out o_joins text,
  out o_where text
)
language plpgsql stable as $$
declare
  v_joins text[] := '{}';
  v_branches integer[] := '{}';
  v_tests text[] := '{}';
  v_document boolean := p_sort = '$createdAt';
  v_part record;
  v_key record;
begin
  for v_part in select * from app_private.filter_parts(p_filter) loop
    v_key := app_private.document_key_sql(p_live, p_type, v_part.key, v_part.condition, p_sort);
    if v_key.o_join is not null and v_key.o_join <> all (v_joins) then
      v_joins := v_joins || v_key.o_join;
    end if;
    v_branches := v_branches || v_part.branch;
    v_tests := v_tests || v_key.o_test;
    v_document := v_document or v_part.key = '$createdAt';
  end loop;
  o_joins := case when v_document then ' join app_public.document d on d.id = t.document_id' else '' end
    || array_to_string(v_joins, '');
  o_where := concat_ws(' and ', format('t.live = %L and t.node_type = ''document''', p_live),
    app_private.filter_where_sql(v_branches, v_tests));
end;
$$;

comment on function app_private.document_items_where(boolean, jsonb, text, text) is 'The joins after the variant pick `v` (document `d` when the filter or sort `p_sort` needs it, value rows of meta conditions of type `p_type`) and the WHERE conditions over node `t` of a filter.';


create or replace function app_private.document_items_from(
  p_live boolean,
  p_context app_public.document_variant_context,
  p_filter jsonb,
  p_sort text,
  p_type text
) returns text
language plpgsql stable as $$
declare
  v_parts record := app_private.document_items_where(p_live, p_filter, p_sort, p_type);
begin
  return format(' from app_private.document_node t cross join lateral %s v%s%s where %s',
    app_private.document_pick_sql(p_live, p_context), v_parts.o_joins,
    case when p_sort not like '$%' then format(' left join app_private.document_variant_value s on s.variant_id = v.id and %s',
      app_private.value_row_sql(app_private.document_meta_field(p_type, p_sort), p_live, 's')) else '' end,
    v_parts.o_where);
end;
$$;

comment on function app_private.document_items_from(boolean, app_public.document_variant_context, jsonb, text, text) is 'FROM and WHERE clause over the document nodes `t` of the draft or live tree with the variant `v` the context picks, the joins `document_items_where` adds, and the value row (alias `s`) of a meta sort `p_sort`.';


create or replace function app_private.document_sort_column(p_live boolean, p_sort text, p_filter jsonb, p_type text) returns text
language plpgsql stable as $$
declare
  v_field app_private.index_field;
  v_parents jsonb := app_private.document_parent_ids(p_filter -> '$parent');
  v_column text;
begin
  if p_sort not like '$%' then
    v_field := app_private.document_meta_field(p_type, p_sort);
    if v_field.multiple or v_field.kind = 'boolean' then
      raise exception 'Meta field % cannot be sorted by', p_sort using errcode = 'BL013';
    end if;
    return format('s.%I', app_private.index_value_column(v_field.kind));
  end if;
  v_column := case p_sort
    when '$tree' then case
      when jsonb_typeof(v_parents) = 'array' and jsonb_array_length(v_parents) = 1 then 't.order_index'
      else 't.sort_path'
    end
    when '$name' then 't.name'
    when '$createdAt' then 'd.created_at'
    when '$updatedAt' then 'v.updated_at'
    when '$publishedAt' then case when p_live then 'v.published_at' else 'coalesce(v.published_at, ''infinity'')' end
  end;
  if v_column is null then
    raise exception 'Documents cannot be sorted by %', p_sort using errcode = 'BL013';
  end if;
  return v_column;
end;
$$;

comment on function app_private.document_sort_column(boolean, text, jsonb, text) is 'The SQL value a page sorted by `p_sort` orders on: a system order, or a single-valued non-boolean meta field of type `p_type` on value row `s`; raises `BL013` for anything else. Siblings of one `$parent` order on their own index.';


-- Stays inlinable while callers pass rows and a lateral tree path, so `(...).*` reads plain columns.
create or replace function app_private.document_item_of(
  t app_private.document_node,
  v app_public.document_variant,
  p_created_at timestamptz,
  p_tree_path uuid[],
  p_context app_public.document_variant_context,
  p_fields text[]
) returns app_public.document_item
language sql immutable as $$
  select row(
    t.document_id, t.type, t.name, t.slug_path, p_tree_path, p_tree_path[cardinality(p_tree_path) - 1],
    row(v.id, v.display_name, v.start_at, v.end_at)::app_public.document_item_variant,
    v.status,
    case
      when p_fields is null then case when t.live then v.published_metadata else v.current_metadata end -> 'fields'
      else app_private.pick_keys(case when t.live then v.published_metadata else v.current_metadata end -> 'fields', p_fields)
    end,
    v.published_at, p_created_at, v.updated_at, t.live, p_context, p_fields
  )::app_public.document_item
$$;

comment on function app_private.document_item_of(app_private.document_node, app_public.document_variant, timestamptz, uuid[], app_public.document_variant_context, text[]) is 'The document item of node `t` showing variant `v`, with the meta fields of the tree''s side narrowed to `p_fields` (all when null).';

grant execute on function app_private.document_item_of(app_private.document_node, app_public.document_variant, timestamptz, uuid[], app_public.document_variant_context, text[]) to ":DB_ROLE_USER";


-- Meta sorts walk the value index in two arms, values and empty rows, each stopping after a page; the pick is
-- checked behind `offset 0`, as its estimate otherwise makes every post look sorted first
-- (57k pages, 23k posts by date: 59 -> 2 ms, with a date range 3 ms, draft 4 ms).
create or replace function app_private.document_meta_page_sql(
  p_live boolean,
  p_context app_public.document_variant_context,
  p_filter jsonb,
  p_sort text,
  p_type text,
  p_desc boolean,
  p_anchor text,
  p_anchor_tie uuid,
  p_limit integer,
  p_offset integer
) returns text
language plpgsql stable as $$
declare
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_compare text := case when p_desc then '<' else '>' end;
  v_field app_private.index_field := app_private.document_meta_field(p_type, p_sort);
  v_column text := format('s.%I', app_private.index_value_column(v_field.kind));
  v_parts record := app_private.document_items_where(p_live, p_filter, p_sort, p_type);
  v_from text := format(
    ' from app_private.document_variant_value s join app_public.document_variant sv on sv.id = s.variant_id'
    || ' join app_private.document_node t on t.live = %1$L and t.document_id = sv.document_id'
    || ' cross join lateral (select p.* from %2$s p where p.id = s.variant_id offset 0) v%3$s where %4$s and %5$s',
    p_live, app_private.document_pick_sql(p_live, p_context), v_parts.o_joins, v_parts.o_where,
    app_private.value_row_sql(v_field, p_live, 's'));
  v_arm text := '(select %1$s as branch, t.id as node_id, v.id as variant_id, t.path, %2$s as sort_value, s.variant_id as tie, t.document_id%3$s and %4$s order by %5$s limit %6$s)';
  v_arms text[] := '{}';
begin
  if p_anchor_tie is null or (p_anchor is not null) or p_desc then
    v_arms := v_arms || format(v_arm, 0, v_column, v_from,
      v_column || ' is not null' || case when p_anchor is not null
        then format(' and (%s, s.variant_id) %s (%L, %L)', v_column, v_compare, p_anchor, p_anchor_tie) else '' end,
      format('%1$s %2$s, s.variant_id %2$s', v_column, v_direction), p_limit + p_offset);
  end if;
  if p_anchor_tie is null or p_anchor is null or not p_desc then
    v_arms := v_arms || format(v_arm, 1, v_column, v_from,
      app_private.empty_index_row_sql('s') || case when p_anchor_tie is not null and p_anchor is null
        then format(' and s.variant_id %s %L', v_compare, p_anchor_tie) else '' end,
      format('s.variant_id %s', v_direction), p_limit + p_offset);
  end if;
  return format(
    'select node_id, variant_id, path, sort_value, tie, document_id from (%1$s) as arms'
    || ' order by branch %2$s, sort_value %2$s, tie %2$s limit %3$s offset %4$s',
    array_to_string(v_arms, ' union all '), v_direction, p_limit, p_offset);
end;
$$;

comment on function app_private.document_meta_page_sql(boolean, app_public.document_variant_context, jsonb, text, text, boolean, text, uuid, integer, integer) is 'Page rows of a read sorted by meta field `p_sort`, driven by its value rows: values in order, then pages without a value (first when descending), after the cursor value `p_anchor` and variant `p_anchor_tie`. Pages whose variant has no value rows yet are left out.';


-- 57k pages: `$tree`, `$name`, `$parent` and `$within` walk indexes (1-3 ms, 500 rows 7 ms, offset 5,000 10 ms); timestamp
-- sorts pick a variant per match first (site-wide 80 ms, one type 35 ms, one section 1.3 ms; 15k pages 20 ms). Counts: 6-20 ms.
create or replace function app_private.document_page_sql(
  p_live boolean,
  p_context app_public.document_variant_context,
  p_filter jsonb,
  p_sort text,
  p_desc boolean,
  p_after uuid,
  p_limit integer,
  p_offset integer,
  p_fields text[]
) returns text
language plpgsql stable as $$
declare
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_type text := app_private.document_filter_type(p_filter);
  v_sort text := app_private.document_sort_column(p_live, p_sort, p_filter, v_type);
  v_meta boolean := p_sort not like '$%';
  v_value text;
  v_tie uuid;
  v_rows integer;
  v_page text;
begin
  if p_after is not null then
    execute format('select %s::text, %s%s and t.document_id = %L', v_sort, case when v_meta then 'v.id' else 't.document_id' end,
      app_private.document_items_from(p_live, p_context, null, p_sort, v_type), p_after) into v_value, v_tie;
    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception 'Document % is not part of this listing', p_after using errcode = 'BL014';
    end if;
  end if;
  v_page := case when v_meta
    then app_private.document_meta_page_sql(p_live, p_context, p_filter, p_sort, v_type, p_desc, v_value, v_tie, p_limit, p_offset)
    else format(
      'select t.id as node_id, v.id as variant_id, t.path, %1$s as sort_value, t.document_id as tie, t.document_id%2$s%3$s'
      || ' order by %1$s %4$s, t.document_id %4$s limit %5$s offset %6$s',
      v_sort, app_private.document_items_from(p_live, p_context, p_filter, p_sort, v_type),
      case when p_after is null then '' else format(' and (%s, t.document_id) %s (%L, %L)',
        v_sort, case when p_desc then '<' else '>' end, v_value, p_after) end,
      v_direction, p_limit, p_offset)
  end;
  return format(
    'select (app_private.document_item_of(t, v, d.created_at, tp.ids, row(%1$L::timestamptz, %2$L::uuid[])::app_public.document_variant_context, %3$L::text[])).*'
    || ' from (%4$s) as page'
    || ' join app_private.document_node t on t.live = %5$L and t.id = page.node_id'
    || ' join app_public.document_variant v on v.id = page.variant_id'
    || ' join app_public.document d on d.id = page.document_id'
    || ' cross join lateral (select array('
    ||   'select n.document_id from unnest(string_to_array(page.path::text, ''.'')) with ordinality as l(label, position)'
    ||   ' join app_private.document_node n on n.live = %5$L and n.id = replace(l.label, ''_'', ''-'')::uuid'
    ||   ' where n.node_type = ''document'' order by l.position'
    || ') as ids offset 0) as tp'
    || ' order by page.sort_value %6$s, page.tie %6$s',
    (p_context).at, (p_context).variants, p_fields, v_page, p_live, v_direction
  );
end;
$$;

comment on function app_private.document_page_sql(boolean, app_public.document_variant_context, jsonb, text, boolean, uuid, integer, integer, text[]) is 'Page query for `documentItemsList`: matching items sorted by `p_sort` (see `document_sort_column`), continuing after document `p_after` or skipping `p_offset` items. Raises `BL013` for an unknown sort and `BL014` when the cursor document is not in the tree or shows no variant.';


create or replace function app_private.document_read_problems(p_live boolean, p_filter jsonb, p_sort text) returns text[]
language plpgsql stable as $$
declare
  v_type text := app_private.document_filter_type(p_filter);
  v_problems text[] := '{}';
  v_part record;
begin
  begin
    for v_part in select * from app_private.filter_parts(p_filter) loop
      begin
        perform app_private.document_key_sql(p_live, v_type, v_part.key, v_part.condition, p_sort);
      exception when sqlstate 'BL013' then
        v_problems := v_problems || sqlerrm;
      end;
    end loop;
  exception when sqlstate 'BL013' then
    v_problems := v_problems || sqlerrm;
  end;
  if p_sort is not null then
    begin
      perform app_private.document_sort_column(p_live, p_sort, p_filter, v_type);
    exception when sqlstate 'BL013' then
      v_problems := v_problems || sqlerrm;
    end;
  end if;
  return v_problems;
end;
$$;

comment on function app_private.document_read_problems(boolean, jsonb, text) is 'Every `BL013` problem of a filter and sort: the shape of the filter, or each condition and the sort checked on their own.';


create or replace function app_public.document_items(
  p_published boolean default false,
  p_context app_public.document_variant_context default null,
  p_filter jsonb default null,
  p_sort text default null,
  p_desc boolean default false,
  p_after uuid default null,
  p_first integer default 50,
  p_offset integer default null,
  p_fields text[] default null
) returns setof app_public.document_item
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off
rows 50 as $$
begin
  p_published := coalesce(p_published, false);
  perform app_private.assert_content_read(p_published);
  return query execute app_private.document_page_sql(
    p_published, p_context, p_filter, coalesce(p_sort, '$tree'), coalesce(p_desc, false), p_after,
    app_private.page_limit(p_first), app_private.page_offset(p_after, p_offset), p_fields
  );
exception when sqlstate 'BL013' then
  perform app_private.refuse_read(sqlerrm, app_private.document_read_problems(p_published, p_filter, coalesce(p_sort, '$tree')));
end;
$$;

comment on function app_public.document_items(boolean, app_public.document_variant_context, jsonb, text, boolean, uuid, integer, integer, text[]) is E'@behavior +queryField:resource:list -queryField:resource:connection -listPageArgs\nOne page of pages from the draft tree (needs `content_read`) or with `pPublished` the live one, each showing the variant `pContext` picks; pages without one are left out, folders always. `pFilter` maps `$id`, `$type`, `$slugPath` (e.g. `about/team`, slashes around it ignored), `$createdAt` (the document''s), `$updatedAt` and `$publishedAt` (the variant''s; never-published drafts have none) to a value or a condition object: `eq`, `in` (up to 500 values), `gt`, `gte` and `lt`, `lte` test the value; `ne` and `notIn` also match pages without one; `exists` tests for one, as `null` does for its absence. With a single `$type` at the top level (a value, `eq` or a one-element `in`), the indexed meta fields of that type take the same conditions; list fields match when one value fits, take `all` (every listed value present) and match `ne`/`notIn` when no value does, and reference fields take `within`. Meta conditions see stored values, not schema defaults. `$parent` takes the document id of the page directly above, `in` with several, or null for the top level. `$within` and `$notWithin` take a document id or up to 50, matching those pages and everything below them. `$or` (2 to 8 objects) and `$not` combine conditions one level deep, at most 16 in all; `$not` matches exactly the pages its conditions do not. `pSort` takes `$tree` (depth-first, the default), `$name`, `$createdAt`, `$updatedAt`, `$publishedAt` (never-published drafts last ascending) or, with a single `$type`, an indexed single-valued non-boolean meta field (pages without a value last ascending, first descending); `pAfter` continues after that document, `pOffset` instead skips up to 10,000 pages. `pFields` narrows `data` to those top-level meta fields. At most 500 pages per page.';


create or replace function app_public.document_items_count(
  p_published boolean default false,
  p_context app_public.document_variant_context default null,
  p_filter jsonb default null,
  p_cap integer default 10000
) returns integer
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off as $$
begin
  p_published := coalesce(p_published, false);
  perform app_private.assert_content_read(p_published);
  return app_private.capped_count(
    app_private.document_items_from(p_published, p_context, p_filter, null, app_private.document_filter_type(p_filter)),
    p_cap
  );
exception when sqlstate 'BL013' then
  perform app_private.refuse_read(sqlerrm, app_private.document_read_problems(p_published, p_filter, null));
end;
$$;

comment on function app_public.document_items_count(boolean, app_public.document_variant_context, jsonb, integer) is 'How many pages `documentItemsList` would match, counting up to `pCap` + 1; a result above `pCap` means "more than".';


create or replace function app_public.document_item_ancestors(p_item app_public.document_item)
returns setof app_public.document_item
language sql stable rows 4 as $$
  select (app_private.document_item_of(t, v, d.created_at, p_item.tree_path[1 : a.position::integer], p_item.context, p_item.fields)).*
  from (
    select a.id, a.position
    from unnest(p_item.tree_path[1 : cardinality(p_item.tree_path) - 1]) with ordinality as a(id, position)
    offset 0
  ) a
  join app_private.document_node t on t.live = p_item.live and t.document_id = a.id
  cross join lateral app_private.document_variant_pick(t.document_id, p_item.live, (p_item.context).at, (p_item.context).variants) v
  join app_public.document d on d.id = t.document_id
  order by a.position
$$;

comment on function app_public.document_item_ancestors(app_public.document_item) is E'@behavior +typeField:resource:list -typeField:resource:connection -queryField:resource:list -queryField:resource:connection -listPageArgs\nThe pages above, topmost first, read like the item itself: from the same tree, showing the variant the same context picks and with the same meta fields. Pages without such a variant are left out.';

grant execute on function app_public.document_item_ancestors(app_public.document_item) to ":DB_ROLE_USER";
--! EndIncluded functions/document-reads.sql

--! split: 35-document-index.sql
create table app_private.document_variant_value (
  variant_id   uuid not null references app_public.document_variant(id) on delete cascade,
  field_id     integer not null references app_private.index_field(id) on delete cascade,
  text_value   text,
  num_value    double precision,
  time_value   timestamptz,
  bool_value   boolean,
  ref_value    uuid,
  in_draft     boolean not null default false,
  in_published boolean not null default false,
  constraint document_variant_value_state check (in_draft or in_published)
) with (fillfactor = 90);

comment on table app_private.document_variant_value is 'Value index of document meta: one row per variant, indexed meta field and value, flagged for draft, live meta or both. A single-valued field without a value keeps one all-null row, so sorts reach it.';

create unique index document_variant_value_key on app_private.document_variant_value
  (variant_id, field_id, text_value, num_value, time_value, bool_value, ref_value) nulls not distinct;
create index document_variant_value_text_idx on app_private.document_variant_value (field_id, text_value, variant_id)
  where text_value is not null;
create index document_variant_value_num_idx on app_private.document_variant_value (field_id, num_value, variant_id)
  where num_value is not null;
create index document_variant_value_time_idx on app_private.document_variant_value (field_id, time_value, variant_id)
  where time_value is not null;
create index document_variant_value_ref_idx on app_private.document_variant_value (field_id, ref_value, variant_id)
  where ref_value is not null;
create index document_variant_value_empty_idx on app_private.document_variant_value (field_id, variant_id)
  where num_nulls(text_value, num_value, time_value, bool_value, ref_value) = 5;

create statistics app_private.document_variant_value_text_stats (mcv, ndistinct)
  on field_id, text_value from app_private.document_variant_value;
create statistics app_private.document_variant_value_num_stats (mcv, ndistinct)
  on field_id, num_value from app_private.document_variant_value;
create statistics app_private.document_variant_value_bool_stats (mcv, ndistinct)
  on field_id, bool_value from app_private.document_variant_value;
create statistics app_private.document_variant_value_empty_stats (mcv)
  on field_id, (num_nulls(text_value, num_value, time_value, bool_value, ref_value)) from app_private.document_variant_value;

--! Included functions/document-index.sql
create or replace function app_private.document_type_fields(p_type text) returns app_private.index_field[]
language sql stable as $$
  select array(select f from app_private.index_field f where f.document_type = p_type and f.retired_at is null)
$$;

comment on function app_private.document_type_fields(text) is 'The active indexed meta fields of a document type.';


create or replace function app_private.index_document_variants(p_ids uuid[], p_live boolean) returns void
language plpgsql volatile set jit = off as $$
begin
  perform app_private.lock_index_spec(p_shared => true);
  with fresh as (
    select v.id as variant_id, r.field_id, r.text_value, r.num_value, r.time_value, r.bool_value, r.ref_value
    from app_public.document_variant v
    cross join lateral (
      select case when p_live then v.published_metadata else v.current_metadata end as meta
    ) as m
    cross join lateral (select app_private.document_type_fields(m.meta ->> 'type') as list offset 0) as f
    cross join lateral app_private.value_rows(f.list, m.meta -> 'fields') as r
    where v.id = any (p_ids)
  ),
  stale as (
    select dv.ctid as row_ref, dv.in_draft, dv.in_published
    from app_private.document_variant_value dv
    where dv.variant_id = any (p_ids)
      and case when p_live then dv.in_published else dv.in_draft end
      and not exists (
        select 1 from fresh f
        where f.variant_id = dv.variant_id and f.field_id = dv.field_id
          and (f.text_value, f.num_value, f.time_value, f.bool_value, f.ref_value)
            is not distinct from (dv.text_value, dv.num_value, dv.time_value, dv.bool_value, dv.ref_value)
      )
  ),
  dropped as (
    delete from app_private.document_variant_value dv
    using stale s
    where dv.ctid = s.row_ref and not (case when p_live then s.in_draft else s.in_published end)
  ),
  unflagged as (
    update app_private.document_variant_value dv
    set in_draft = dv.in_draft and p_live,
        in_published = dv.in_published and not p_live
    from stale s
    where dv.ctid = s.row_ref and (case when p_live then s.in_draft else s.in_published end)
  )
  insert into app_private.document_variant_value as dv
    (variant_id, field_id, text_value, num_value, time_value, bool_value, ref_value, in_draft, in_published)
  select f.variant_id, f.field_id, f.text_value, f.num_value, f.time_value, f.bool_value, f.ref_value, not p_live, p_live
  from fresh f
  where not exists (
    select 1 from app_private.document_variant_value o
    where o.variant_id = f.variant_id and o.field_id = f.field_id
      and (o.text_value, o.num_value, o.time_value, o.bool_value, o.ref_value)
        is not distinct from (f.text_value, f.num_value, f.time_value, f.bool_value, f.ref_value)
      and case when p_live then o.in_published else o.in_draft end
  )
  on conflict (variant_id, field_id, text_value, num_value, time_value, bool_value, ref_value)
  do update set
    in_draft = dv.in_draft or excluded.in_draft,
    in_published = dv.in_published or excluded.in_published;
end;
$$;

comment on function app_private.index_document_variants(uuid[], boolean) is 'Syncs the meta value index of the given variants with their draft or, with `p_live`, live meta, writing only changed rows.';


create or replace function app_private.tg__document_variant_values() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if tg_op = 'INSERT' or new.current_metadata is distinct from old.current_metadata then
    perform app_private.index_document_variants(array[new.id], false);
    perform pg_notify('document_meta:changed', json_build_object(
      'documentId', new.document_id, 'variantId', new.id, 'type', new.current_metadata ->> 'type'
    )::text);
  end if;
  if tg_op = 'INSERT' or new.published_metadata is distinct from old.published_metadata then
    perform app_private.index_document_variants(array[new.id], true);
  end if;
  return null;
end;
$$;

comment on function app_private.tg__document_variant_values() is 'Reindexes the meta values of a variant whose draft or live meta changed, and announces draft meta changes on `document_meta:changed`.';


create or replace function app_private.finish_document_reindex() returns void
language plpgsql volatile as $$
begin
  delete from app_private.index_field where document_type is not null and retired_at is not null;
  perform app_private.announce_cache_change('document_index:changed', 'reindex');
end;
$$;

comment on function app_private.finish_document_reindex() is 'Finishes a document reindex: deletes retired meta fields with their values and announces it on `document_index:changed`, recording it for `cache_changes_since`.';
--! EndIncluded functions/document-index.sql

create trigger _300_document_variant_values_insert
  after insert on app_public.document_variant
  for each row when (new.current_metadata is not null or new.published_metadata is not null)
  execute function app_private.tg__document_variant_values();
create trigger _300_document_variant_values_update
  after update of current_metadata, published_metadata on app_public.document_variant
  for each row when (
    new.current_metadata is distinct from old.current_metadata
    or new.published_metadata is distinct from old.published_metadata
  )
  execute function app_private.tg__document_variant_values();

--! split: 36-audit-publish-changes.sql
create table app_public.audit_publish_change (
  id                         uuid primary key not null default uuidv7(),
  audit_id                   uuid not null references app_public.audit_log(id) on delete cascade,
  operation                  app_public.publish_op_kind not null,
  label                      text,
  document_id                uuid,
  variant_id                 uuid,
  variant_name               text,
  item_id                    uuid,
  collection_name            text,
  before_document_history_id uuid references app_public.document_publish_history(id) on delete set null,
  after_document_history_id  uuid references app_public.document_publish_history(id) on delete set null,
  before_item_history_id     uuid references app_public.collection_item_history(id) on delete set null,
  after_item_history_id      uuid references app_public.collection_item_history(id) on delete set null,

  constraint audit_publish_change_one_target check ((variant_id is null) <> (item_id is null))
);

-- A 37k-change publish: first page by label 20 ms, label search 23 ms.
create index audit_publish_change_audit_idx on app_public.audit_publish_change (audit_id, label, id);
create index audit_publish_change_before_document_idx on app_public.audit_publish_change (before_document_history_id) where before_document_history_id is not null;
create index audit_publish_change_after_document_idx on app_public.audit_publish_change (after_document_history_id) where after_document_history_id is not null;
create index audit_publish_change_before_item_idx on app_public.audit_publish_change (before_item_history_id) where before_item_history_id is not null;
create index audit_publish_change_after_item_idx on app_public.audit_publish_change (after_item_history_id) where after_item_history_id is not null;

comment on table app_public.audit_publish_change is E'@behavior -insert -update -delete -query:resource:list -query:resource:connection\nOne content change of an applied publish: a document variant or a collection item that went live or offline, pointing at the history entries before and after it. Read through `AuditPublishDetail.changes`; needs `audit_read`, and its history entries need `content_read`.';
comment on constraint audit_publish_change_audit_id_fkey on app_public.audit_publish_change is E'@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on constraint audit_publish_change_before_document_history_id_fkey on app_public.audit_publish_change is E'@fieldName beforeDocumentHistory\n@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on constraint audit_publish_change_after_document_history_id_fkey on app_public.audit_publish_change is E'@fieldName afterDocumentHistory\n@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on constraint audit_publish_change_before_item_history_id_fkey on app_public.audit_publish_change is E'@fieldName beforeItemHistory\n@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on constraint audit_publish_change_after_item_history_id_fkey on app_public.audit_publish_change is E'@fieldName afterItemHistory\n@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on column app_public.audit_publish_change.audit_id is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nThe publish audit entry this change belongs to.';
comment on column app_public.audit_publish_change.operation is '`publish_content` when the target went live, `unpublish` when it went offline, `delete` when a published item deletion went live.';
comment on column app_public.audit_publish_change.label is 'The document name or item title when the publish applied. Null when the target had none.';
comment on column app_public.audit_publish_change.document_id is 'The document of a variant change. Null for item changes.';
comment on column app_public.audit_publish_change.variant_id is 'The variant that changed. Null for item changes.';
comment on column app_public.audit_publish_change.variant_name is 'The variant''s display name when the publish applied. Null for item changes.';
comment on column app_public.audit_publish_change.item_id is 'The collection item that changed. Null for variant changes.';
comment on column app_public.audit_publish_change.collection_name is 'The collection of an item change. Null for variant changes.';
comment on column app_public.audit_publish_change.before_document_history_id is 'The variant''s history entry before the publish. Null for its first publish and once the entry was purged with its document.';
comment on column app_public.audit_publish_change.after_document_history_id is 'The variant''s history entry this publish wrote. Null once it was purged with its document.';
comment on column app_public.audit_publish_change.before_item_history_id is 'The item''s history entry before the publish. Null for its first publish and once the entry was purged with its item.';
comment on column app_public.audit_publish_change.after_item_history_id is 'The item''s history entry this publish wrote. Null once it was purged with its item.';

alter table app_public.audit_publish_change enable row level security;

create policy audit_publish_change_select on app_public.audit_publish_change
  for select using ((select app_public.has_permission('audit_read')));

grant select on app_public.audit_publish_change to ":DB_ROLE_USER";

--! Included functions/audit-publish-changes.sql
create or replace function app_public.audit_publish_detail_changes(
  d app_public.audit_publish_detail,
  p_search text default null,
  p_target_id uuid default null
)
returns setof app_public.audit_publish_change
language sql stable as $$
  select c.* from app_public.audit_publish_change c
  where c.audit_id = d.audit_id
    and (p_search is null or strpos(lower(c.label), lower(p_search)) > 0)
    and (p_target_id is null or p_target_id in (c.variant_id, c.item_id, c.document_id))
  order by c.label, c.id
$$;

comment on function app_public.audit_publish_detail_changes(app_public.audit_publish_detail, text, uuid) is 'The content changes of this publish ordered by label, optionally only those whose label contains `p_search` (case-insensitive) or that concern the variant, document or item `p_target_id`.';

grant execute on function app_public.audit_publish_detail_changes(app_public.audit_publish_detail, text, uuid) to ":DB_ROLE_USER";


-- Driven by one scan of the publish's history rows; item ops join through the unique
-- (publish_id, tree, target_id, operation) key. Right after a site-wide publish the statistics still
-- show its ops pending, and a join on (publish_id, status) went quadratic (11 s).
-- 47k-op publish: audit 0.8 s with 37k change rows and a 587 kB detail row; inline diffs took 2.6 s and 41 MB.
create or replace function app_private.record_publish_changes(p_audit_id uuid, p_publish_id uuid)
returns void
language sql volatile as $$
  insert into app_public.audit_publish_change
    (audit_id, operation, label, document_id, variant_id, variant_name, before_document_history_id, after_document_history_id)
  select p_audit_id,
         case h.action when 'publish' then 'publish_content' else 'unpublish' end::app_public.publish_op_kind,
         coalesce(dt.name, st.name, pt.name, pst.name, (
           -- A node this publish deleted is gone from every tree; its delete op keeps the last name.
           select (app_public.publish_operation_deleted_node(po)).name
           from app_public.publish_operation po
           where po.operation = 'delete' and po.expected_prior_state ->> 'document_id' = h.document_id::text
             and po.publish_id = p_publish_id
           order by po.publish_id desc, po.id desc limit 1
         )),
         h.document_id, h.variant_id, v.display_name, prev.id, h.id
  from (
    select distinct on (h.variant_id) h.id, h.document_id, h.variant_id, h.created_at, h.action
    from app_public.document_publish_history h
    where h.publish_id = p_publish_id and h.variant_id is not null
    order by h.variant_id, h.created_at desc, h.id desc
  ) h
  left join lateral (
    select p.id from app_public.document_publish_history p
    where p.variant_id = h.variant_id and (p.created_at, p.id) < (h.created_at, h.id)
      and p.publish_id is distinct from p_publish_id
    order by p.created_at desc, p.id desc limit 1
  ) prev on true
  left join app_public.document_variant v on v.id = h.variant_id
  left join app_public.document_tree dt on dt.document_id = h.document_id
  left join app_public.symbol_tree st on st.document_id = h.document_id
  left join app_public.published_tree pt on pt.document_id = h.document_id
  left join app_public.published_symbol_tree pst on pst.document_id = h.document_id;

  insert into app_public.audit_publish_change
    (audit_id, operation, label, item_id, collection_name, before_item_history_id, after_item_history_id)
  select p_audit_id, po.operation, po.payload ->> 'title', h.item_id, po.payload ->> 'collection', prev.id, h.id
  from (
    select distinct on (h.item_id) h.id, h.item_id, h.created_at, h.action
    from app_public.collection_item_history h
    where h.publish_id = p_publish_id
    order by h.item_id, h.created_at desc, h.id desc
  ) h
  join app_public.publish_operation po
    on po.publish_id = p_publish_id and po.tree = 'collection' and po.target_id = h.item_id and po.status = 'applied'
    and (po.operation = 'publish_content') = (h.action = 'publish')
  left join lateral (
    select p.id from app_public.collection_item_history p
    where p.item_id = h.item_id and (p.created_at, p.id) < (h.created_at, h.id)
      and p.publish_id <> p_publish_id
    order by p.created_at desc, p.id desc limit 1
  ) prev on true;
$$;

comment on function app_private.record_publish_changes(uuid, uuid) is 'Writes one change row per variant and item the publish took live or offline, pointing at the history entries around it.';
--! EndIncluded functions/audit-publish-changes.sql

--! Included functions/publish-history-retention.sql
create or replace function app_private.prune_document_publish_history(p_keep_recent integer, p_keep_monthly_days integer)
returns bigint
language sql volatile as $$
  with ranked as (
    select id, document_id, variant_id, created_at,
           row_number() over (partition by document_id order by created_at desc, id desc) as recency_rank
    from app_public.document_publish_history
  ),
  month_keep as (
    select distinct on (document_id, date_trunc('month', created_at)) id
    from ranked
    where recency_rank > p_keep_recent and created_at > now() - make_interval(days => p_keep_monthly_days)
    order by document_id, date_trunc('month', created_at), recency_rank
  ),
  deleted as (
    delete from app_public.document_publish_history h
    using ranked r
    where h.id = r.id and r.recency_rank > p_keep_recent
      and (r.variant_id is null or exists (
        select 1 from app_public.document_publish_history n
        where n.variant_id = r.variant_id and (n.created_at, n.id) > (r.created_at, r.id)))
      and r.id not in (select id from month_keep)
      and r.id not in (select history_id from app_private.pending_content_restore)
      and not exists (select 1 from app_public.audit_publish_change c where c.before_document_history_id = r.id)
      and not exists (select 1 from app_public.audit_publish_change c where c.after_document_history_id = r.id)
    returning 1
  )
  select count(*) from deleted
$$;

comment on function app_private.prune_document_publish_history(integer, integer) is 'Deletes document history beyond the `p_keep_recent` newest entries per document, keeping the newest entry of every variant (the next publish compares against it), one entry per month for `p_keep_monthly_days`, every snapshot a pending content restore still needs and every entry a publish audit points at. Returns how many entries it deleted.';


create or replace function app_private.prune_collection_item_history(p_keep_recent integer, p_keep_monthly_days integer)
returns bigint
language sql volatile as $$
  with ranked as (
    select id, item_id, created_at,
           row_number() over (partition by item_id order by created_at desc, id desc) as recency_rank
    from app_public.collection_item_history
  ),
  month_keep as (
    select distinct on (item_id, date_trunc('month', created_at)) id
    from ranked
    where recency_rank > p_keep_recent and created_at > now() - make_interval(days => p_keep_monthly_days)
    order by item_id, date_trunc('month', created_at), recency_rank
  ),
  deleted as (
    delete from app_public.collection_item_history h
    using ranked r
    where h.id = r.id and r.recency_rank > p_keep_recent
      and r.id not in (select id from month_keep)
      and not exists (select 1 from app_public.audit_publish_change c where c.before_item_history_id = r.id)
      and not exists (select 1 from app_public.audit_publish_change c where c.after_item_history_id = r.id)
    returning 1
  )
  select count(*) from deleted
$$;

comment on function app_private.prune_collection_item_history(integer, integer) is 'Deletes item history beyond the `p_keep_recent` newest entries per item, keeping one entry per month for `p_keep_monthly_days` and every entry a publish audit points at. Returns how many entries it deleted.';
--! EndIncluded functions/publish-history-retention.sql

--! split: 37-collection-item-audit.sql
--! Included functions/audit-collection-item.sql
create or replace function app_private.audit_collection_items(
  p_action app_public.audit_action,
  p_ids uuid[]
) returns void
language sql volatile security definer set search_path = pg_catalog, public as $$
  with items as (
    select i.id, i.updated_by, c.name as collection_name, i.data ->> c.title_field as title
    from app_public.collection_item i
    join app_public.collection c on c.id = i.collection_id
    where i.id = any (p_ids)
  ),
  logged as (
    insert into app_public.audit_log (action, entity_type, entity_id, user_id)
    select p_action, 'collection_item', i.id, coalesce(app_public.current_user_id(), i.updated_by)
    from items i
    order by i.id
    returning id, entity_id
  )
  insert into app_public.audit_collection_item_detail (audit_id, collection_name, title)
  select logged.id, i.collection_name, i.title
  from logged
  join items i on i.id = logged.entity_id
$$;

comment on function app_private.audit_collection_items(app_public.audit_action, uuid[]) is 'Writes one collection item audit entry per item as the current user, or the item''s last editor when no user acts.';


create or replace function app_private.audit_collection_items_created() returns trigger
language plpgsql volatile as $$
begin
  perform app_private.audit_collection_items('COLLECTION_ITEM_CREATED', array(select id from inserted));
  return null;
end;
$$;

comment on function app_private.audit_collection_items_created() is 'Audits every item an insert statement added, an import of thousands in one pass.';
--! EndIncluded functions/audit-collection-item.sql

create trigger _900_audit_created
  after insert on app_public.collection_item
  referencing new table as inserted
  for each statement execute function app_private.audit_collection_items_created();

--! split: 38-handoff-sessions.sql
alter table app_auth."session"
  add column "grantClientId" text references app_auth."oauthClient" ("clientId") on delete cascade,
  add column "grantSessionId" text references app_auth."session" ("id") on delete cascade,
  add column "grantScope" text,
  add constraint session_grant_shape check (
    ("grantClientId" is null) = ("grantSessionId" is null)
    and ("grantClientId" is null) = ("grantScope" is null)
  );

comment on column app_auth."session"."grantClientId" is 'The application whose grant this session was handed off from; the session ends with that grant. Null for a session someone signed in to directly.';
comment on column app_auth."session"."grantSessionId" is 'The sign-in behind that grant, which native app tokens carry as `grant_sid`. Null for a session someone signed in to directly.';
comment on column app_auth."session"."grantScope" is 'The scopes of the access token the session was handed off from; its permissions never exceed them. Null for a session someone signed in to directly.';

create index session_grant_session_idx on app_auth."session" ("grantSessionId") where "grantSessionId" is not null;
create index session_grant_client_idx on app_auth."session" ("grantClientId") where "grantClientId" is not null;

--! Included functions/handoff-sessions.sql
create or replace function app_private.tg__bound_grant_session() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_grant_expires_at timestamptz;
begin
  select r."expiresAt" into v_grant_expires_at
    from app_auth."oauthRefreshToken" r
   where r."userId" = new."userId" and r."clientId" = new."grantClientId"
     and r."sessionId" = new."grantSessionId"
     and r.revoked is null and r."expiresAt" > now()
   order by r."expiresAt" desc
   limit 1
   for share;
  if v_grant_expires_at is null and TG_OP = 'INSERT' then
    raise exception 'The grant this session continues has ended'
      using errcode = 'insufficient_privilege', constraint = 'session_grant_live';
  end if;
  new."expiresAt" := least(new."expiresAt", coalesce(v_grant_expires_at, old."expiresAt"));
  return new;
end;
$$;

comment on function app_private.tg__bound_grant_session() is 'Keeps a handed-off session within its grant: refuses one whose grant holds no live refresh token, and never lets it outlast that token, so it expires with a grant the app stopped refreshing. The token is locked for share, so a concurrent revocation either waits and then ends the session, or is seen here.';

create or replace function app_private.tg__end_grant_sessions() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_token app_auth."oauthRefreshToken" := case when TG_OP = 'DELETE' then old else new end;
begin
  delete from app_auth."session" s
   where s."grantSessionId" = v_token."sessionId"
     and s."grantClientId" = v_token."clientId"
     and s."userId" = v_token."userId"
     and not exists (
       select 1 from app_auth."oauthRefreshToken" r
        where r."sessionId" = v_token."sessionId" and r."clientId" = v_token."clientId"
          and r."userId" = v_token."userId" and r.revoked is null and r."expiresAt" > now()
     );
  return null;
end;
$$;

comment on function app_private.tg__end_grant_sessions() is 'Ends the sessions handed off from the grant of a revoked or deleted refresh token once the grant holds no live one: after a revocation, after reuse tore down the token family, or when its tokens are deleted with the user or the application.';
--! EndIncluded functions/handoff-sessions.sql

create trigger _200_bound_grant_session
  before insert or update of "expiresAt" on app_auth."session"
  for each row when (new."grantClientId" is not null)
  execute function app_private.tg__bound_grant_session();

-- Rotation revokes the old token together with `rotatedAt`; only a revocation without a successor ends the grant.
create trigger _300_end_grant_sessions_on_revoke
  after update of revoked on app_auth."oauthRefreshToken"
  for each row when (old.revoked is null and new.revoked is not null and new."rotatedAt" is null)
  execute function app_private.tg__end_grant_sessions();

-- A sweep deletes rotated, revoked or expired tokens, whose sessions already ended or expired with them.
create trigger _300_end_grant_sessions_on_delete
  after delete on app_auth."oauthRefreshToken"
  for each row when (old.revoked is null and old."rotatedAt" is null and old."expiresAt" > now())
  execute function app_private.tg__end_grant_sessions();

--! split: 39-tree-move-relative.sql
create type app_public.tree_position as enum ('before', 'after', 'inside');

comment on type app_public.tree_position is 'Where a moved node goes relative to its target: right `before` or `after` it among its siblings, or `inside` it as its last child.';

--! Included functions/tree-move-relative.sql
create or replace function app_private.move_tree_node_relative_impl(
  p_table regclass,
  p_node_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  v_parent_id uuid;
  v_target_key text collate "C";
  v_previous_key text collate "C";
  v_key text;
begin
  perform app_private.assert_permission(p_permission);
  if p_position is null then
    raise exception 'A position is required' using errcode = 'null_value_not_allowed';
  end if;

  perform app_private.lock_tree(p_table);
  if p_position = 'inside' then
    v_parent_id := p_target_id;
    v_key := app_private.place_order_key(p_table, 'parent_id', v_parent_id);
  else
    execute format('select parent_id, order_index from %s where id = $1', p_table)
      into v_parent_id, v_target_key using p_target_id;
    if v_target_key is null then
      raise exception 'Node % to place the node next to does not exist', p_target_id using errcode = 'BL026';
    end if;
    -- `after` passes the target's own key: a move places a key another node holds right after it.
    v_key := v_target_key;
    if p_position = 'before' then
      execute format(
        'select max(order_index collate "C") from %s where %s and order_index collate "C" < $2',
        p_table, case when v_parent_id is null then 'parent_id is null' else 'parent_id = $1' end
      ) into v_previous_key using v_parent_id, v_target_key;
      v_key := app_private.order_key_between(v_previous_key, v_target_key);
    end if;
  end if;

  if p_table = 'app_public.document_tree'::regclass then
    return app_private.move_document_node_impl(p_node_id, v_parent_id, v_key);
  end if;
  return app_private.move_tree_node_impl(p_table, p_node_id, v_parent_id, v_key, p_permission);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.move_tree_node_relative_impl(regclass, uuid, uuid, app_public.tree_position, app_public.permission) to ":DB_ROLE_USER";


create or replace function app_public.move_tree_node_relative(
  p_node_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.move_tree_node_relative_impl('app_public.document_tree', p_node_id, p_target_id, p_position);
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_tree_node_relative(uuid, uuid, app_public.tree_position) is 'Moves a page node relative to another node and computes its order index on the server: right before or after `pTargetId` among its siblings, or inside it as its last child. A null `pTargetId` with `inside` moves the node to the end of the top level. Updates `path`, `sortPath` and `slugPath` for the node and all its descendants. Raises an error if the target does not exist or the move would create a cycle.';

grant execute on function app_public.move_tree_node_relative(uuid, uuid, app_public.tree_position) to ":DB_ROLE_USER";


create or replace function app_public.move_symbol_node_relative(
  p_node_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.move_tree_node_relative_impl('app_public.symbol_tree', p_node_id, p_target_id, p_position);
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_symbol_node_relative(uuid, uuid, app_public.tree_position) is 'Moves a symbol tree node relative to another node and computes its order index on the server: right before or after `pTargetId` among its siblings, or inside it as its last child. A null `pTargetId` with `inside` moves the node to the end of the top level. Updates paths for the node and all its descendants. Raises an error if the target does not exist or the move would create a cycle.';

grant execute on function app_public.move_symbol_node_relative(uuid, uuid, app_public.tree_position) to ":DB_ROLE_USER";


create or replace function app_public.move_template_node_relative(
  p_node_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.move_tree_node_relative_impl('app_public.template_tree', p_node_id, p_target_id, p_position);
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_template_node_relative(uuid, uuid, app_public.tree_position) is 'Moves a template tree node relative to another node and computes its order index on the server: right before or after `pTargetId` among its siblings, or inside it as its last child. A null `pTargetId` with `inside` moves the node to the end of the top level. Updates paths for the node and all its descendants. Raises an error if the target does not exist or the move would create a cycle.';

grant execute on function app_public.move_template_node_relative(uuid, uuid, app_public.tree_position) to ":DB_ROLE_USER";


create or replace function app_public.move_asset_node_relative(
  p_node_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position
) returns app_public.asset_tree as $$
declare
  result_id uuid;
  result app_public.asset_tree;
begin
  result_id := app_private.move_tree_node_relative_impl('app_public.asset_tree', p_node_id, p_target_id, p_position, p_permission => 'asset_write');
  select * into result from app_public.asset_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_asset_node_relative(uuid, uuid, app_public.tree_position) is 'Moves an asset tree node relative to another node and computes its order index on the server: right before or after `pTargetId` among its siblings, or inside it as its last child. A null `pTargetId` with `inside` moves the node to the end of the top level. Updates paths for the node and all its descendants. Raises an error if the target does not exist or the move would create a cycle.';

grant execute on function app_public.move_asset_node_relative(uuid, uuid, app_public.tree_position) to ":DB_ROLE_USER";
--! EndIncluded functions/tree-move-relative.sql

--! split: 40-asset-versions.sql
create table app_public.asset_version (
  id                uuid primary key not null default uuidv7(),
  asset_id          uuid not null references app_public.asset(id) on delete cascade,
  version           int not null,
  storage_key       text not null unique,
  content_type      text not null,
  original_filename text not null,
  size_bytes        bigint not null,
  etag              text,
  width             int,
  height            int,
  duration_seconds  double precision,
  exif              jsonb,
  thumbhash         text,
  sha256            text,
  uploaded_by       text references app_auth."user"(id) on delete set null,
  uploaded_at       timestamptz not null,
  replaced_at       timestamptz,

  constraint asset_version_number_unique unique (asset_id, version)
);

create unique index asset_version_current_idx on app_public.asset_version (asset_id) where replaced_at is null;
create index asset_version_replaced_at_idx on app_public.asset_version (replaced_at) where replaced_at is not null;
create index asset_version_uploaded_by_idx on app_public.asset_version (uploaded_by) where uploaded_by is not null;

comment on table app_public.asset_version is E'@behavior -query:resource:list -query:resource:connection\nThe files an asset has had since its file was first replaced, the current one included. An asset whose file was never replaced has no versions. Read through `Asset.versions`; needs `asset_read`.';
comment on constraint asset_version_asset_id_fkey on app_public.asset_version is E'@foreignFieldName versions\n@behavior -manyRelation:resource:list';
comment on constraint asset_version_number_unique on app_public.asset_version is E'@behavior -single -update -delete';
comment on constraint asset_version_storage_key_key on app_public.asset_version is E'@behavior -single -update -delete';
comment on column app_public.asset_version.version is E'@behavior +attribute:orderBy\nCounts the files of the asset from 1, the first upload.';
comment on column app_public.asset_version.storage_key is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nObject-storage key. Server-side only.';
comment on column app_public.asset_version.original_filename is 'Client filename of this file, for display and downloads.';
comment on column app_public.asset_version.exif is E'@behavior -attribute:select\nExtracted technical metadata of this file.';
comment on column app_public.asset_version.uploaded_by is E'@behavior -attribute:select\nThe user who uploaded this file. Null once the user was deleted. Read through `uploadedByUser`.';
comment on column app_public.asset_version.uploaded_at is 'When this file became the asset''s file; for version 1, when the asset was uploaded.';
comment on column app_public.asset_version.replaced_at is 'When another file took its place, by a replacement or by restoring another version. Null for the file the asset serves now. Replaced files are removed after the version retention window.';

alter table app_public.asset_version enable row level security;

create policy asset_version_select on app_public.asset_version
  for select using ((select app_public.has_permission('asset_read')));

grant select on app_public.asset_version to ":DB_ROLE_USER";

--! Included functions/asset-versions.sql
create or replace function app_public.asset_version_uploaded_by_user(v app_public.asset_version)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = v.uploaded_by;
end;

comment on function app_public.asset_version_uploaded_by_user(app_public.asset_version) is 'The user who uploaded this file. Null once the user is gone.';

grant execute on function app_public.asset_version_uploaded_by_user(app_public.asset_version) to ":DB_ROLE_USER";


create or replace function app_private.apply_asset_version(
  p_version app_public.asset_version,
  p_actor text
) returns app_public.asset
language sql volatile as $$
  update app_public.asset a
  set storage_key = p_version.storage_key,
      content_type = p_version.content_type,
      original_filename = p_version.original_filename,
      size_bytes = p_version.size_bytes,
      etag = p_version.etag,
      width = p_version.width,
      height = p_version.height,
      duration_seconds = p_version.duration_seconds,
      exif = p_version.exif,
      thumbhash = p_version.thumbhash,
      sha256 = p_version.sha256,
      -- A classification still running describes the file that just left.
      classification_status = case when a.classification_status = 'pending' then 'skipped' else a.classification_status end,
      updated_by = p_actor
  where a.id = p_version.asset_id
  returning a.*;
$$;

comment on function app_private.apply_asset_version(app_public.asset_version, text) is 'Makes a version the file its asset serves: copies the file columns onto the asset and leaves alt text, caption, tags and custom metadata alone. A classification that has not finished is skipped.';


create or replace function app_private.promote_asset_replacement(
  p_staging_id uuid,
  p_content_type text,
  p_width int,
  p_height int,
  p_duration_seconds double precision,
  p_exif jsonb,
  p_thumbhash text,
  p_sha256 text
) returns app_public.asset
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_target app_public.asset;
  v_staging app_public.asset;
  v_version app_public.asset_version;
begin
  -- Target before staging row: the order a purge of the target cascades in.
  select t.* into v_target
  from app_public.asset s
  join app_public.asset t on t.id = s.replaces_asset_id
  where s.id = p_staging_id
  for update of t;

  select * into v_staging
  from app_public.asset
  where id = p_staging_id and state = 'processing'
  for update;
  if not found then
    return null;
  end if;

  insert into app_public.asset_version
    (asset_id, version, storage_key, content_type, original_filename, size_bytes, etag,
     width, height, duration_seconds, exif, thumbhash, sha256, uploaded_by, uploaded_at)
  select v_target.id, 1, v_target.storage_key, v_target.content_type, v_target.original_filename,
         v_target.size_bytes, v_target.etag, v_target.width, v_target.height, v_target.duration_seconds,
         v_target.exif, v_target.thumbhash, v_target.sha256, v_target.created_by, v_target.created_at
  where not exists (select 1 from app_public.asset_version where asset_id = v_target.id);

  update app_public.asset_version
  set replaced_at = now()
  where asset_id = v_target.id and replaced_at is null;

  -- The version keeps the upload's id, so the id still leads to the asset once the upload row is gone.
  insert into app_public.asset_version
    (id, asset_id, version, storage_key, content_type, original_filename, size_bytes, etag,
     width, height, duration_seconds, exif, thumbhash, sha256, uploaded_by, uploaded_at)
  select p_staging_id, v_target.id, max(v.version) + 1, v_staging.storage_key,
         coalesce(p_content_type, v_staging.content_type), v_staging.original_filename,
         v_staging.size_bytes, v_staging.etag, p_width, p_height, p_duration_seconds,
         p_exif, p_thumbhash, p_sha256, v_staging.created_by, now()
  from app_public.asset_version v
  where v.asset_id = v_target.id
  returning * into v_version;

  delete from app_public.asset where id = p_staging_id;

  v_target := app_private.apply_asset_version(v_version, v_staging.created_by);
  perform app_private.audit_asset_event('ASSET_REPLACED', v_target, v_staging.created_by, v_staging.created_via);
  return v_target;
end;
$$;

comment on function app_private.promote_asset_replacement(uuid, text, int, int, double precision, jsonb, text, text) is 'Worker-only: makes a processed replacement upload the file of the asset it replaces. The first replacement also records the outgoing file as version 1. The upload row is deleted and the new version takes its id, so `assetVersion(rowId: <upload id>)` answers with the replaced asset. Audited as `ASSET_REPLACED` for the uploader. Returns the replaced asset, or null when the upload is no longer `processing`.';


create or replace function app_public.restore_asset_version(p_version_id uuid) returns app_public.asset
language plpgsql volatile strict security definer set search_path = pg_catalog, public as $$
declare
  v_version app_public.asset_version;
  v_asset app_public.asset;
  v_actor text := app_private.actor_user_id();
begin
  perform app_private.assert_permission('asset_write');

  select a.* into v_asset
  from app_public.asset a
  where a.id = (select v.asset_id from app_public.asset_version v where v.id = p_version_id)
  for update;
  select * into v_version from app_public.asset_version where id = p_version_id for update;
  if not found then
    raise exception 'Asset version % does not exist', p_version_id using errcode = 'no_data_found';
  end if;
  if v_version.replaced_at is null then
    return v_asset;
  end if;
  if (app_public.asset_replacement_upload(v_asset)).id is not null then
    raise exception 'Asset % has a replacement in flight', v_asset.id using errcode = 'BL028';
  end if;

  update app_public.asset_version
  set replaced_at = now()
  where asset_id = v_asset.id and replaced_at is null;

  update app_public.asset_version
  set replaced_at = null
  where id = p_version_id
  returning * into v_version;

  v_asset := app_private.apply_asset_version(v_version, v_actor);
  perform app_private.audit_asset_event('ASSET_VERSION_RESTORED', v_asset, v_actor, app_public.current_client_id());
  return v_asset;
end;
$$;

comment on function app_public.restore_asset_version(uuid) is 'Makes an earlier file of an asset the one it serves again; the file it replaces stays in the version list. No file is copied, so the version keeps its id and number. Alt text, caption, tags and custom metadata stay as they are. Does nothing for the current version; fails with `BL028` while a replacement is uploading. Requires `asset_write`.';

grant execute on function app_public.restore_asset_version(uuid) to ":DB_ROLE_USER";


create or replace function app_private.asset_storage_keys(p_asset_ids uuid[]) returns setof text
language sql stable as $$
  select a.storage_key from app_public.asset a where a.id = any(p_asset_ids)
  union
  select v.storage_key from app_public.asset_version v where v.asset_id = any(p_asset_ids)
  union
  select s.storage_key from app_public.asset s where s.replaces_asset_id = any(p_asset_ids)
$$;

comment on function app_private.asset_storage_keys(uuid[]) is 'Every storage object the given assets hold: their file, the files of their versions and those of their replacement uploads.';


create or replace function app_private.purge_asset_versions(p_days int) returns integer
language plpgsql volatile as $$
declare
  v_keys text[];
begin
  with removed as (
    delete from app_public.asset_version v
    where v.replaced_at < now() - make_interval(days => p_days)
    returning v.storage_key
  )
  select array_agg(storage_key) into v_keys from removed;

  perform app_private.enqueue_object_deletion(v_keys);
  return coalesce(cardinality(v_keys), 0);
end;
$$;

comment on function app_private.purge_asset_versions(int) is 'Worker-only: deletes the versions replaced more than the given number of days ago and queues the removal of their storage objects. The current version of an asset always stays. Returns the number of versions removed.';


create or replace function app_private.get_asset_version_download_info(
  p_asset_id uuid,
  p_version_id uuid
) returns table (
  storage_key text,
  content_type text,
  original_filename text,
  size_bytes bigint,
  etag text
) as $$
begin
  perform app_private.assert_permission('asset_read');

  return query
    select v.storage_key, v.content_type, v.original_filename, v.size_bytes, v.etag
    from app_public.asset_version v
    where v.id = p_version_id and v.asset_id = p_asset_id;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.get_asset_version_download_info(uuid, uuid) is 'Delivery lookup backing the version download endpoint: storage key and headers of one version of an asset. Requires the `asset_read` permission (raises otherwise). Empty when the asset has no such version.';

grant execute on function app_private.get_asset_version_download_info(uuid, uuid) to ":DB_ROLE_USER";
--! EndIncluded functions/asset-versions.sql

--! split: 41-site-schema.sql
create table app_private.site_schema (
  id        boolean primary key default true check (id),
  revision  text not null,
  synced_at timestamptz not null default now()
);

comment on table app_private.site_schema is 'The revision of the schemas an app last synced through `syncContentIndexSpec`; a single row.';
comment on column app_private.site_schema.revision is 'The revision the app reported with its spec, or `spec:` and the md5 of the spec when it reported none.';
comment on column app_private.site_schema.synced_at is 'When an app last synced its schemas.';

--! Included functions/site-schema.sql
create or replace function app_private.record_site_schema(p_revision text) returns void
language plpgsql volatile as $$
declare
  v_previous text;
begin
  insert into app_private.site_schema as s (revision) values (p_revision)
  on conflict (id) do update set revision = excluded.revision, synced_at = now()
  returning old.revision into v_previous;
  if v_previous is distinct from p_revision then
    perform pg_notify('site_schema:changed', json_build_object('revision', p_revision)::text);
  end if;
end;
$$;

comment on function app_private.record_site_schema(text) is 'Stores the schema revision of a sync and announces it on `site_schema:changed` when it differs from the stored one.';
--! EndIncluded functions/site-schema.sql

--! split: 42-collection-move-relative.sql
--! Included functions/collection-move-relative.sql
create or replace function app_private.collection_key_before(
  p_collection app_public.collection,
  p_parent_id uuid,
  p_key text
) returns text
language sql stable as $$
  select app_private.order_key_between((
    select max(i.order_index) from app_public.collection_item i
    where i.collection_id = p_collection.id and i.order_index < p_key
      and app_private.collection_parent_id(i.data, p_collection.parent_field) is not distinct from p_parent_id
  ), p_key)
$$;

comment on function app_private.collection_key_before(app_public.collection, uuid, text) is 'The order key right before key `p_key` among the items below `p_parent_id` (null: the top level) of a sortable collection. Callers hold the collection''s tree lock.';


create or replace function app_public.move_collection_item_relative(
  p_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position,
  p_revision integer default null
) returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
  v_item app_public.collection_item;
  v_target app_public.collection_item;
  v_parent uuid;
  v_reparented boolean;
  v_data jsonb;
  v_key text;
begin
  perform app_private.assert_content_write();
  if p_position is null then
    raise exception 'A position is required' using errcode = 'null_value_not_allowed';
  end if;
  v_collection := app_private.begin_item_write(p_id);
  perform app_private.lock_collection_tree(v_collection.id);
  v_item := app_private.lock_collection_item(p_id, p_revision);
  if v_item.deleted_at is not null then
    raise exception 'Collection item % is deleted', p_id using errcode = 'BL022',
      detail = jsonb_build_array(app_private.deleted_item(p_id, 0))::text;
  end if;
  if not v_collection.sortable and (v_collection.parent_field is null or p_position <> 'inside') then
    raise exception 'Items of this collection keep no manual order' using errcode = 'BL013';
  end if;

  if p_position = 'inside' then
    if v_collection.parent_field is null and p_target_id is not null then
      raise exception 'Only items of a tree go inside another item' using errcode = 'BL013';
    end if;
    v_parent := p_target_id;
  else
    select * into v_target from app_public.collection_item
    where id = p_target_id and collection_id = v_collection.id and deleted_at is null;
    if not found then
      raise exception 'Collection item % to place the item next to does not exist', p_target_id
        using errcode = 'BL023';
    end if;
    v_parent := app_private.collection_parent_id(v_target.data, v_collection.parent_field);
  end if;

  v_reparented := v_collection.parent_field is not null
    and app_private.collection_parent_id(v_item.data, v_collection.parent_field) is distinct from v_parent;
  v_data := case
    when v_reparented then jsonb_set(v_item.data, array[v_collection.parent_field],
      app_private.collection_parent_ref(v_collection.name, v_parent))
    else v_item.data
  end;
  if v_collection.sortable then
    v_key := case
      when p_position = 'before' and v_target.order_index is not null
        then app_private.collection_key_before(v_collection, v_parent, v_target.order_index)
      else app_private.place_collection_order_key(v_collection, v_data, v_target.order_index, p_id)
    end;
  end if;
  if not v_reparented and v_key is not distinct from v_item.order_index then
    return v_item;
  end if;

  update app_public.collection_item
  set data = v_data,
      order_index = coalesce(v_key, order_index),
      revision = revision + v_reparented::integer,
      updated_at = now(),
      updated_by = app_public.current_user_id()
  where id = p_id
  returning * into v_item;
  if v_reparented then
    perform app_private.assert_collection_parents(v_collection.id, array[p_id]);
    perform app_private.assert_collection_acyclic(v_collection.id, p_id);
    perform app_private.index_collection_items(array[p_id], false);
  end if;
  if v_collection.parent_field is not null then
    perform app_private.refresh_collection_paths(v_collection.id, array[p_id], false, true);
  end if;
  perform app_private.collection_items_written(v_collection.id, array[p_id], p_data_changed => v_reparented);
  perform app_private.audit_collection_items('COLLECTION_ITEM_MOVED', array[p_id]);
  return v_item;
end;
$$;

comment on function app_public.move_collection_item_relative(uuid, uuid, app_public.tree_position, integer) is 'Moves an item relative to another item of its collection and computes its order key on the server: right before or after `pTargetId` among its siblings, or inside it as its last child. A null `pTargetId` with `inside` moves the item to the end of the top level. In a tree a new parent must lie outside the item''s subtree, at most 64 levels deep (`BL017`); trees that keep no manual order take only `inside`, and flat ones refuse moves (`BL013`). Fails with `BL011` once the item moved on from `pRevision`; a null revision skips that check. Needs `content_write`.';

grant execute on function app_public.move_collection_item_relative(uuid, uuid, app_public.tree_position, integer) to ":DB_ROLE_USER";
--! EndIncluded functions/collection-move-relative.sql

--! split: 43-cache-changes.sql
create table app_public.cache_change (
  id         bigint generated always as identity primary key,
  topic      text not null,
  event      text not null,
  subject_id uuid,
  items      uuid[],
  created_at timestamptz not null default now()
);

create index cache_change_created_at_idx on app_public.cache_change (created_at);

comment on table app_public.cache_change is E'@behavior -insert -update -delete -single -query:resource:list -query:resource:connection\nA change to published content that the site''s caches depend on, other than a publish. Kept for a day, so an app that lost its subscription replays what it missed through `cacheChangesSinceList`.';
comment on column app_public.cache_change.id is 'Orders the changes as they happened.';
comment on column app_public.cache_change.topic is 'The subscription topic that announced the change: `document_variant:all`, `asset:published`, `document_index:changed` or `collection:changed`.';
comment on column app_public.cache_change.event is 'The announced event, such as `update`, `delete`, `window` or `reindex`.';
comment on column app_public.cache_change.subject_id is 'The changed variant, asset or collection. Null for a document reindex.';
comment on column app_public.cache_change.items is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nThe changed items of a collection; read through `itemIds`.';
comment on column app_public.cache_change.created_at is 'When the change went live, at the end of its transaction.';

alter table app_public.cache_change enable row level security;

create policy cache_change_select on app_public.cache_change
  for select using ((select app_private.can_read_content()));

grant select on table app_public.cache_change to ":DB_ROLE_USER";

--! Included functions/cache-changes.sql
create or replace function app_private.announce_cache_change(
  p_topic text,
  p_event text,
  p_subject_id uuid default null,
  p_items uuid[] default null
) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform pg_notify(p_topic, json_strip_nulls(json_build_object(
    'event', p_event,
    'id', p_subject_id,
    'items', p_items
  ))::text);
  if p_event <> 'draft' then
    insert into app_public.cache_change (topic, event, subject_id, items)
    values (p_topic, p_event, p_subject_id, p_items);
  end if;
end;
$$;

comment on function app_private.announce_cache_change(text, text, uuid, uuid[]) is 'Announces a change on a cache topic as `{event, id, items}`, leaving out null keys, and, unless it concerns drafts only, records it so `cache_changes_since` can replay it.';


create or replace function app_private.tg__cache_change() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.announce_cache_change(
    tg_argv[0],
    tg_argv[1],
    case when tg_op = 'DELETE' then old.id else new.id end
  );
  return null;
end;
$$;

comment on function app_private.tg__cache_change() is 'Announces and records the row''s change on the cache topic `TG_ARGV[0]` as event `TG_ARGV[1]`.';


create or replace function app_public.cache_changes_since(p_since timestamptz)
returns setof app_public.cache_change stable
begin atomic
  select c.* from app_public.cache_change c
  where c.created_at > p_since
  order by c.id;
end;

comment on function app_public.cache_changes_since(timestamptz) is E'@behavior +queryField:resource:list -queryField:resource:connection\nChanges to published content after `since` other than publishes, oldest first: what a cache subscriber missed while it was disconnected. Covers the last day.';


create or replace function app_public.cache_change_variant(p_change app_public.cache_change)
returns app_public.document_variant stable
begin atomic
  select v.* from app_public.document_variant v
  where p_change.topic = 'document_variant:all' and v.id = p_change.subject_id;
end;

comment on function app_public.cache_change_variant(app_public.cache_change) is 'The changed variant. Null once it was deleted, when the reader may not see it, and for other topics.';


create or replace function app_public.cache_change_collection(p_change app_public.cache_change)
returns app_public.collection stable
begin atomic
  select c.* from app_public.collection c
  where p_change.topic = 'collection:changed' and c.id = p_change.subject_id;
end;

comment on function app_public.cache_change_collection(app_public.cache_change) is 'The changed collection. Null when the reader may not see it, and for other topics.';


create or replace function app_public.cache_change_item_ids(p_change app_public.cache_change)
returns uuid[] stable
begin atomic
  select p_change.items
  where p_change.topic = 'collection:changed'
    and exists (select 1 from app_public.collection c where c.id = p_change.subject_id);
end;

comment on function app_public.cache_change_item_ids(app_public.cache_change) is 'The changed items of the collection. Null after a reindex, when more than 100 items changed, and when the reader may not see the collection.';


create or replace function app_private.prune_cache_changes(p_retention_days integer) returns integer
language sql volatile as $$
  with pruned as (
    delete from app_public.cache_change
    where created_at < now() - make_interval(days => p_retention_days)
    returning 1
  )
  select count(*)::integer from pruned
$$;

comment on function app_private.prune_cache_changes(integer) is 'Worker-only: deletes cache changes older than `p_retention_days`. Returns how many.';
--! EndIncluded functions/cache-changes.sql

create constraint trigger _900_date_at_commit
  after insert on app_public.cache_change
  deferrable initially deferred
  for each row execute function app_private.tg__date_at_commit('created_at');

-- Settings columns only, as for `document_variant:doc:*`. Global channel: no
-- `status` (publishChanged covers publish apply) and only rows the
-- published-only select policy exposes, so drafts never leak ids.
create trigger _900_cache_change_variant_insert
  after insert on app_public.document_variant
  for each row when (new.status in ('published', 'changed'))
  execute function app_private.tg__cache_change('document_variant:all', 'create');
create trigger _900_cache_change_variant_update
  after update of start_at, end_at, display_name, order_index
  on app_public.document_variant
  for each row when (old.status in ('published', 'changed') or new.status in ('published', 'changed'))
  execute function app_private.tg__cache_change('document_variant:all', 'update');
create trigger _900_cache_change_variant_delete
  after delete on app_public.document_variant
  for each row when (old.status in ('published', 'changed'))
  execute function app_private.tg__cache_change('document_variant:all', 'delete');

--! split: 90-private-execute.sql
-- Postgres grants execute on every new routine to public, so the sweep runs here once every routine exists.
revoke execute on all routines in schema app_private from public;
-- Anonymous callers keep only their explicit grants.
revoke execute on all routines in schema app_public from public;
grant execute on all routines in schema app_public to ":DB_ROLE_USER";

-- Routines of later migrations start out the same. Only the form without a schema can
-- revoke from public; it covers extension functions too, so it follows every extension.
alter default privileges revoke execute on routines from public;
alter default privileges in schema app_public grant execute on routines to ":DB_ROLE_USER";
