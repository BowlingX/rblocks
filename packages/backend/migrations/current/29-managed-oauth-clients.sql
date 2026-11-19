create type app_public.oauth_client_kind as enum ('machine', 'app', 'self_registered', 'resource_server');

comment on type app_public.oauth_client_kind is '`machine` clients authenticate with their own credentials (client_credentials), `app` clients act on behalf of a consenting user, `self_registered` clients registered themselves dynamically (for example MCP connectors), `resource_server` clients exchange tokens issued for them for backend tokens (RFC 8693), as a separately hosted MCP endpoint does.';


--!include functions/oauth-client-kind.sql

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

--!include functions/managed-oauth-clients.sql

--!include functions/authorized-apps.sql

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


--!include functions/service-identity.sql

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
