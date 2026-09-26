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
