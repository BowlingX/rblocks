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
