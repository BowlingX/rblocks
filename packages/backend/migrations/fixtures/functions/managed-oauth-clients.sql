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
  update app_auth."oauthClient" set disabled = p_disabled, "updatedAt" = now() where "clientId" = p_client_id;
  if not found then
    return false;
  end if;
  if p_disabled then
    update app_auth."oauthRefreshToken" set revoked = now() where "clientId" = p_client_id and revoked is null;
    update app_auth."oauthAccessToken" set revoked = now() where "clientId" = p_client_id and revoked is null;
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
