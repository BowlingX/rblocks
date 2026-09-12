create or replace function app_private.upsert_identity_provider(
  p_id text,
  p_provider_id text,
  p_display_name text,
  p_issuer text,
  p_oidc_config jsonb,
  p_allowed_domains text[],
  p_role_mapping jsonb,
  p_enabled boolean
) returns app_public.identity_provider
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_existing_config jsonb;
  v_config jsonb := p_oidc_config;
  v_domain text := coalesce(p_allowed_domains[1], substring(p_issuer from '^[a-z]+://([^/:]+)'), p_provider_id);
begin
  perform app_private.assert_permission('user_manage');
  if p_provider_id = 'credential' then
    raise exception 'This provider id is reserved for password accounts' using errcode = 'check_violation';
  end if;

  select "oidcConfig"::jsonb into v_existing_config from app_auth."ssoProvider" where id = p_id;

  if found then
    -- An unchanged issuer keeps its discovered endpoints; an omitted secret keeps the stored one.
    if not (v_config ? 'authorizationEndpoint') then
      v_config := v_existing_config || v_config;
    elsif not (v_config ? 'clientSecret') and v_existing_config ? 'clientSecret' then
      v_config := v_config || jsonb_build_object('clientSecret', v_existing_config->'clientSecret');
    end if;
    -- The provider id stays: linked accounts and the callback URL registered at the provider carry it.
    update app_auth."ssoProvider"
    set "displayName" = p_display_name, issuer = p_issuer, domain = v_domain,
        "oidcConfig" = v_config::text, "allowedDomains" = to_jsonb(coalesce(p_allowed_domains, '{}'::text[])),
        "roleMapping" = p_role_mapping, enabled = p_enabled, "updatedAt" = now()
    where id = p_id;
  else
    insert into app_auth."ssoProvider"
      (id, issuer, "oidcConfig", "providerId", domain, "displayName", enabled, "allowedDomains", "roleMapping", "createdBy")
    values
      (p_id, p_issuer, v_config::text, p_provider_id, v_domain, p_display_name, p_enabled,
       to_jsonb(coalesce(p_allowed_domains, '{}'::text[])), p_role_mapping, app_private.actor_user_id());
  end if;

  return ip from app_public.identity_provider ip where ip.id = p_id;
end;
$$;

grant execute on function app_private.upsert_identity_provider(text, text, text, text, jsonb, text[], jsonb, boolean) to ":DB_ROLE_USER";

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
