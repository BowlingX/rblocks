create type app_public.oauth_client_kind as enum ('machine', 'app', 'self_registered');

comment on type app_public.oauth_client_kind is '`machine` clients authenticate with their own credentials (client_credentials), `app` clients act on behalf of a consenting user, `self_registered` clients registered themselves dynamically (for example MCP connectors).';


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
    c."applicationType" as application_type,
    coalesce(c."skipConsent", false) as skip_consent,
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
comment on column app_public.managed_oauth_client.token_endpoint_auth_method is 'How the client authenticates at the token endpoint; `none` for public clients.';
comment on column app_public.managed_oauth_client.application_type is 'Whether the client redirects to a `web` or a `native` target. Null for clients that never redirect.';
comment on column app_public.managed_oauth_client.skip_consent is 'Whether the client is trusted to sign people in without showing the consent screen.';
comment on column app_public.managed_oauth_client.has_secret is 'Whether the client holds a secret that can be rotated.';
comment on column app_public.managed_oauth_client.owner_user_id is 'User who registered the client. Null for provisioned clients.';
comment on column app_public.managed_oauth_client.uri is 'Homepage declared by the client. Null when not declared.';
comment on column app_public.managed_oauth_client.created_at is E'@behavior +attribute:orderBy\nWhen the client was registered.';

grant select on app_public.managed_oauth_client to ":DB_ROLE_USER";

--!include functions/managed-oauth-clients.sql

drop trigger if exists _900_audit on app_auth."oauthClient";
create trigger _900_audit
  after insert on app_auth."oauthClient"
  for each row execute function app_private.tg__audit_oauth_client();


drop trigger if exists _900_audit_secret on app_auth."oauthClient";
create trigger _900_audit_secret
  after update of "clientSecret" on app_auth."oauthClient"
  for each row when (new."clientSecret" is distinct from old."clientSecret")
  execute function app_private.tg__audit_client_secret();


drop trigger if exists _900_audit_consent on app_auth."oauthConsent";
create trigger _900_audit_consent
  after insert or update of scopes or delete on app_auth."oauthConsent"
  for each row execute function app_private.tg__audit_oauth_consent();
