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


--!include functions/identity-providers.sql

create trigger _900_audit
  after insert or update or delete on app_auth."ssoProvider"
  for each row execute function app_private.tg__audit_identity_provider();

-- A foreign key through a generated column, since password accounts have no provider row.
alter table app_auth."account"
  add column "ssoProviderId" text
    generated always as (nullif("providerId", 'credential')) stored
    references app_auth."ssoProvider" ("providerId") on delete cascade;

create index "account_ssoProviderId_idx" on app_auth."account" ("ssoProviderId");


