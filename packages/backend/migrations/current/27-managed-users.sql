create type app_public.user_role as enum ('user', 'publisher', 'admin');

comment on type app_public.user_role is 'Application role of a user. Mirrors the roles in `src/lib/permissions.ts`.';

create type app_public.managed_user_status as enum (
  'active', 'invited', 'invite_expired', 'banned'
);

comment on type app_public.managed_user_status is 'Lifecycle of a managed user: `invited` while the invitation link is valid, `invite_expired` once it lapsed before a password, provider or passkey was set up, `banned` while a ban is in force, otherwise `active`.';

--!include functions/sign-in-methods.sql

create view app_public.managed_user as
  select
    u.id,
    u.name,
    u.email::text as email,
    u.image,
    case when u.role in ('user', 'publisher', 'admin') then u.role::app_public.user_role end as role,
    app_private.user_is_banned(u.banned, u."banExpires") as banned,
    case
      when app_private.user_is_banned(u.banned, u."banExpires") then u."banReason"
    end as ban_reason,
    u."banExpires" as ban_expires,
    u."emailVerified" as email_verified,
    u."createdAt" as created_at,
    case
      when app_private.user_is_banned(u.banned, u."banExpires") then 'banned'
      when not app_private.user_has_sign_in_method(u.id) then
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
  where u.role is distinct from 'service' and app_private.require_permission('user_manage');

comment on view app_public.managed_user is E'@primaryKey id\n@behavior -insert -update -delete\nA user as seen by an administrator, excluding machine clients. Requires the `user_manage` permission (raises otherwise).';
comment on column app_public.managed_user.email is E'@behavior +attribute:filterBy +attribute:orderBy\nSign-in email address.';
comment on column app_public.managed_user.name is E'@behavior +attribute:orderBy\nDisplay name.';
comment on column app_public.managed_user.image is E'@behavior -attribute:filterBy -attribute:orderBy\nProfile picture URL. Null without one.';
comment on column app_public.managed_user.role is E'@behavior +attribute:filterBy +attribute:orderBy\nApplication role. Null when the stored role is not one of the known roles.';
comment on column app_public.managed_user.banned is 'True while a ban is in force.';
comment on column app_public.managed_user.ban_reason is 'Reason recorded with the ban. Null when not banned or none was given.';
comment on column app_public.managed_user.ban_expires is 'When a temporary ban ends. Null for permanent bans and unbanned users.';
comment on column app_public.managed_user.status is E'@behavior +attribute:filterBy +attribute:orderBy\nLifecycle status derived from bans, linked accounts, passkeys and open invitation links.';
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

create table app_private.user_access_revocation (
  user_id    text primary key references app_auth."user" ("id") on delete cascade,
  revoked_at timestamptz not null
);

comment on table app_private.user_access_revocation is 'When an admin last ended every session of a user; OAuth refresh tokens from an earlier sign-in and access tokens issued before it are refused.';

grant select on app_private.user_access_revocation to ":DB_ROLE_CLIENT";

--!include functions/managed-users.sql

create trigger _900_notify_sessions_ended
  after delete on app_auth."session"
  referencing old table as ended
  for each statement execute function app_private.tg__notify_sessions_ended();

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


create trigger _900_audit_role
  after update of role on app_auth."user"
  for each row when (old.role is distinct from new.role)
  execute function app_private.tg__audit_user_role();

create trigger _200_consume_invite_tokens
  after insert on app_auth."account"
  for each row execute function app_private.tg__consume_invite_tokens();

create trigger _200_consume_invite_tokens
  after insert on app_auth."passkey"
  for each row execute function app_private.tg__consume_invite_tokens();
