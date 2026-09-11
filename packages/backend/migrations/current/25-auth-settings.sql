create table app_private.auth_settings (
  id                       boolean primary key default true check (id),
  password_sign_in_enabled boolean not null default true,
  updated_at               timestamptz not null default now(),
  updated_by               text references app_auth."user"(id) on delete set null
);

insert into app_private.auth_settings default values;

-- better-auth's before-hook and the CLI read and reset this row through the
-- client connection; editors only ever see it through `current_auth_settings`.
grant select, update on app_private.auth_settings to ":DB_ROLE_CLIENT";


create type app_public.password_sign_in_blocker as enum (
  'no_enabled_provider', 'no_admin_with_external_account'
);

comment on type app_public.password_sign_in_blocker is 'Why password sign-in cannot be switched off right now: no identity provider is enabled, or no active admin has an account linked to an enabled provider.';

create or replace function app_private.user_is_banned(p_banned boolean, p_ban_expires timestamptz) returns boolean
language sql stable as $$
  select coalesce(p_banned, false) and (p_ban_expires is null or p_ban_expires > now());
$$;

comment on function app_private.user_is_banned(boolean, timestamptz) is 'Whether a ban is in force right now: set and either permanent or not yet expired.';

create or replace function app_private.password_sign_in_blockers() returns app_public.password_sign_in_blocker[]
language sql stable security definer set search_path = pg_catalog, public as $$
  select array_remove(array[
    case when not exists (select 1 from app_auth."ssoProvider" p where p.enabled)
      then 'no_enabled_provider'::app_public.password_sign_in_blocker end,
    case when not exists (
      select 1
      from app_auth."user" u
      join app_auth."account" a on a."userId" = u.id
      join app_auth."ssoProvider" p on p."providerId" = a."providerId" and p.enabled
      where u.role = 'admin' and not app_private.user_is_banned(u.banned, u."banExpires")
    ) then 'no_admin_with_external_account'::app_public.password_sign_in_blocker end
  ], null);
$$;

grant execute on function app_private.password_sign_in_blockers() to ":DB_ROLE_USER";

create or replace function app_private.assert_password_sign_in_safe() returns void
language plpgsql stable security definer set search_path = pg_catalog, public as $$
begin
  if exists (select 1 from app_private.auth_settings s where not s.password_sign_in_enabled)
     and cardinality(app_private.password_sign_in_blockers()) > 0 then
    raise exception 'Password sign-in is disabled and this change would leave no admin able to sign in'
      using errcode = 'BL005';
  end if;
end;
$$;

create or replace function app_private.tg__assert_password_sign_in_safe() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_password_sign_in_safe();
  return null;
end;
$$;

create trigger auth_settings_lockout_guard
  after update on app_private.auth_settings
  for each statement execute function app_private.tg__assert_password_sign_in_safe();

create trigger sso_provider_lockout_guard
  after update of "enabled" or delete on app_auth."ssoProvider"
  for each statement execute function app_private.tg__assert_password_sign_in_safe();

create trigger account_lockout_guard
  after delete on app_auth."account"
  for each statement execute function app_private.tg__assert_password_sign_in_safe();

create trigger user_lockout_guard
  after update of "role", "banned", "banExpires" or delete on app_auth."user"
  for each statement execute function app_private.tg__assert_password_sign_in_safe();


create type app_public.auth_settings as (
  password_sign_in_enabled  boolean,
  password_sign_in_blockers app_public.password_sign_in_blocker[],
  updated_at                timestamptz
);

comment on type app_public.auth_settings is 'Site-wide login settings.';
comment on column app_public.auth_settings.password_sign_in_enabled is 'Whether email and password sign-in (and password resets) are accepted. Passkeys and identity providers are unaffected.';
comment on column app_public.auth_settings.password_sign_in_blockers is 'Empty when password sign-in may be switched off; otherwise the reasons it must stay on.';

create or replace function app_public.current_auth_settings() returns app_public.auth_settings
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.password_sign_in_enabled, app_private.password_sign_in_blockers(), s.updated_at
  from app_private.auth_settings s
  where app_private.require_permission('user_manage');
$$;

comment on function app_public.current_auth_settings() is 'The site login settings. Requires the `user_manage` permission (raises otherwise).';

grant execute on function app_public.current_auth_settings() to ":DB_ROLE_USER";

create or replace function app_public.update_auth_settings(p_password_sign_in_enabled boolean) returns app_public.auth_settings
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');

  update app_private.auth_settings
  set password_sign_in_enabled = p_password_sign_in_enabled,
      updated_at = now(),
      updated_by = app_public.current_user_id();

  perform app_private.audit_admin('AUTH_SETTINGS_UPDATED', null, null, null,
    jsonb_build_object('passwordSignInEnabled', p_password_sign_in_enabled));

  return app_public.current_auth_settings();
end;
$$;

comment on function app_public.update_auth_settings(boolean) is 'Switches email and password sign-in on or off. Switching it off is refused while `passwordSignInBlockers` is not empty. Requires the `user_manage` permission.';

grant execute on function app_public.update_auth_settings(boolean) to ":DB_ROLE_USER";


create type app_public.login_options as (
  password_sign_in_enabled boolean
);

comment on type app_public.login_options is 'What the sign-in screen may offer.';

create or replace function app_public.login_options() returns app_public.login_options
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.password_sign_in_enabled from app_private.auth_settings s;
$$;

comment on function app_public.login_options() is 'Sign-in options for the login screen. Readable without a session.';

grant execute on function app_public.login_options() to ":DB_ROLE_ANON";
grant execute on function app_public.login_options() to ":DB_ROLE_USER";
