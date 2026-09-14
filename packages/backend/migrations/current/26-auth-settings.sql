create table app_private.auth_settings (
  id                       boolean primary key default true check (id),
  password_sign_in_enabled boolean not null default true,
  second_factor_required   boolean not null default false,
  passkey_sign_in_enabled  boolean not null default true,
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

--!include functions/auth-settings-guards.sql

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
  password_sign_in_enabled   boolean,
  password_sign_in_blockers  app_public.password_sign_in_blocker[],
  second_factor_required     boolean,
  can_require_second_factor  boolean,
  passkey_sign_in_enabled    boolean,
  updated_at                 timestamptz
);

comment on type app_public.auth_settings is 'Site-wide login settings.';
comment on column app_public.auth_settings.password_sign_in_enabled is 'Whether email and password sign-in (and password resets) are accepted. Passkeys and identity providers are unaffected.';
comment on column app_public.auth_settings.password_sign_in_blockers is 'Empty when password sign-in may be switched off; otherwise the reasons it must stay on.';
comment on column app_public.auth_settings.second_factor_required is 'Whether accounts with a password must enrol an authenticator app or passkey before they can use the editor. Accounts that sign in through an identity provider only are exempt.';
comment on column app_public.auth_settings.can_require_second_factor is 'Whether the reader has a second factor themselves, and may therefore switch the requirement on.';
comment on column app_public.auth_settings.passkey_sign_in_enabled is 'Whether passkeys can be registered and used to sign in.';

create type app_public.login_options as (
  password_sign_in_enabled boolean,
  passkey_sign_in_enabled  boolean
);

comment on type app_public.login_options is 'What the sign-in screen may offer.';


--!include functions/auth-settings.sql


drop trigger if exists _900_audit on app_private.auth_settings;
create trigger _900_audit
  after update on app_private.auth_settings
  for each row when (
    old.password_sign_in_enabled is distinct from new.password_sign_in_enabled
    or old.second_factor_required is distinct from new.second_factor_required
    or old.passkey_sign_in_enabled is distinct from new.passkey_sign_in_enabled
  )
  execute function app_private.tg__audit_auth_settings();
