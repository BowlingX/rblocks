create type app_public.oauth_client_kind as enum ('machine', 'app', 'self_registered');

comment on type app_public.oauth_client_kind is '`machine` clients authenticate with their own credentials (client_credentials), `app` clients act on behalf of a consenting user, `self_registered` clients registered themselves dynamically (for example MCP connectors).';


create or replace function app_private.oauth_client_kind(
  p_metadata jsonb,
  p_grant_types jsonb
) returns app_public.oauth_client_kind
language sql immutable as $$
  select case
    when not coalesce(p_metadata @> '{"provisioned": true}', false) then 'self_registered'
    when coalesce(p_grant_types @> '["client_credentials"]', false) then 'machine'
    else 'app'
  end::app_public.oauth_client_kind;
$$;

grant execute on function app_private.oauth_client_kind(jsonb, jsonb) to ":DB_ROLE_USER";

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

create or replace function app_public.managed_oauth_client_owner(c app_public.managed_oauth_client)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = c.owner_user_id;
end;

comment on function app_public.managed_oauth_client_owner(app_public.managed_oauth_client) is 'Profile of the user who registered the client. Null for provisioned clients.';

grant execute on function app_public.managed_oauth_client_owner(app_public.managed_oauth_client) to ":DB_ROLE_USER";


create or replace function app_public.set_oauth_client_disabled(p_client_id text, p_disabled boolean) returns app_public.managed_oauth_client
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');

  update app_auth."oauthClient" set disabled = p_disabled, "updatedAt" = now() where "clientId" = p_client_id;
  if not found then
    raise exception 'OAuth client not found' using errcode = 'no_data_found';
  end if;
  if p_disabled then
    update app_auth."oauthRefreshToken" set revoked = now() where "clientId" = p_client_id and revoked is null;
    update app_auth."oauthAccessToken" set revoked = now() where "clientId" = p_client_id and revoked is null;
  end if;

  perform app_private.audit_admin('OAUTH_CLIENT_UPDATED', null, p_client_id, null,
    jsonb_build_object('disabled', p_disabled));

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

drop trigger if exists _900_audit on app_auth."oauthClient";
create trigger _900_audit
  after insert on app_auth."oauthClient"
  for each row execute function app_private.tg__audit_oauth_client();
