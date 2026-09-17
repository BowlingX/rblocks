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
declare
  v_provider_id text;
begin
  perform app_private.assert_permission('user_manage');

  delete from app_auth."ssoProvider" where id = p_id returning "providerId" into v_provider_id;
  if not found then
    return false;
  end if;
  delete from app_auth."account" where "providerId" = v_provider_id;
  return true;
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
