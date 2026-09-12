create type app_public.user_role as enum ('user', 'publisher', 'admin');

comment on type app_public.user_role is 'Application role of a user. Mirrors the roles in `src/lib/permissions.ts`.';

create type app_public.managed_user_status as enum (
  'active', 'invited', 'invite_expired', 'banned'
);

comment on type app_public.managed_user_status is 'Lifecycle of a managed user: `invited` while the invitation link is valid, `invite_expired` once it lapsed without a sign-in, `banned` while a ban is in force, otherwise `active`.';


create view app_public.managed_user as
  select
    u.id,
    u.name,
    u.email::text as email,
    u.image,
    case when u.role in ('user', 'publisher', 'admin') then u.role::app_public.user_role end as role,
    app_private.user_is_banned(u.banned, u."banExpires") as banned,
    u."banReason" as ban_reason,
    u."banExpires" as ban_expires,
    u."emailVerified" as email_verified,
    u."createdAt" as created_at,
    case
      when app_private.user_is_banned(u.banned, u."banExpires") then 'banned'
      when not exists (select 1 from app_auth."account" a where a."userId" = u.id) then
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
  where app_private.require_permission('user_manage');

comment on view app_public.managed_user is E'@primaryKey id\n@behavior -insert -update -delete\nA user as seen by an administrator. Requires the `user_manage` permission (raises otherwise).';
comment on column app_public.managed_user.email is E'@behavior +attribute:filterBy +attribute:orderBy\nSign-in email address.';
comment on column app_public.managed_user.name is E'@behavior +attribute:orderBy\nDisplay name.';
comment on column app_public.managed_user.role is E'@behavior +attribute:filterBy +attribute:orderBy\nApplication role. Null when the stored role is not one of the known roles.';
comment on column app_public.managed_user.banned is 'True while a ban is in force.';
comment on column app_public.managed_user.ban_reason is 'Reason recorded with the ban. Null when not banned or none was given.';
comment on column app_public.managed_user.ban_expires is 'When a temporary ban ends. Null for permanent bans and unbanned users.';
comment on column app_public.managed_user.status is E'@behavior +attribute:filterBy +attribute:orderBy\nLifecycle status derived from bans, linked accounts and open invitation links.';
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


create or replace function app_private.assert_admin_stays(p_user_id text) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  -- Serialises concurrent demotions so two of them cannot both see "another admin remains".
  perform 1 from app_auth."user" where role = 'admin' for update;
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

create or replace function app_private.revoke_user_access(p_user_id text) returns int
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_count int;
begin
  delete from app_auth."session" where "userId" = p_user_id;
  get diagnostics v_count = row_count;
  update app_auth."oauthRefreshToken" set revoked = now() where "userId" = p_user_id and revoked is null;
  update app_auth."oauthAccessToken" set revoked = now() where "userId" = p_user_id and revoked is null;
  return v_count;
end;
$$;

create or replace function app_private.consume_invite_tokens(p_user_id text) returns void
language sql volatile security definer set search_path = pg_catalog, public as $$
  delete from app_auth."verification" where value = p_user_id and identifier like 'reset-password:%';
$$;

grant execute on function app_private.consume_invite_tokens(text) to ":DB_ROLE_USER";


create or replace function app_public.set_user_role(p_user_id text, p_role app_public.user_role) returns app_public.managed_user
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');
  perform app_private.assert_not_self(p_user_id);

  perform 1 from app_auth."user" where id = p_user_id;
  if not found then
    raise exception 'User not found' using errcode = 'no_data_found';
  end if;
  if p_role <> 'admin' then
    perform app_private.assert_admin_stays(p_user_id);
  end if;

  update app_auth."user" set role = p_role::text, "updatedAt" = now() where id = p_user_id;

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
begin
  perform app_private.assert_not_self(p_user_id);
  perform app_private.assert_admin_stays(p_user_id);

  perform app_private.consume_invite_tokens(p_user_id);
  delete from app_auth."user" where id = p_user_id returning email into v_email;
  if not found then
    return false;
  end if;

  perform app_private.audit_admin(p_action, p_user_id, null, null, jsonb_build_object('email', v_email));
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

drop trigger if exists _900_audit_role on app_auth."user";
create trigger _900_audit_role
  after update of role on app_auth."user"
  for each row when (old.role is distinct from new.role)
  execute function app_private.tg__audit_user_role();
