create or replace function app_public.current_auth_settings() returns app_public.auth_settings
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.password_sign_in_enabled, app_private.password_sign_in_blockers(),
         s.second_factor_required,
         app_private.user_has_second_factor(app_public.current_user_id()),
         s.passkey_sign_in_enabled, s.updated_at
  from app_private.auth_settings s
  where app_private.require_permission('user_manage');
$$;

comment on function app_public.current_auth_settings() is 'The site login settings. Requires the `user_manage` permission (raises otherwise).';

grant execute on function app_public.current_auth_settings() to ":DB_ROLE_USER";

create or replace function app_public.update_auth_settings(
  p_password_sign_in_enabled boolean default null,
  p_second_factor_required boolean default null,
  p_passkey_sign_in_enabled boolean default null
) returns app_public.auth_settings
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.assert_permission('user_manage');

  update app_private.auth_settings
  set password_sign_in_enabled = coalesce(p_password_sign_in_enabled, password_sign_in_enabled),
      second_factor_required = coalesce(p_second_factor_required, second_factor_required),
      passkey_sign_in_enabled = coalesce(p_passkey_sign_in_enabled, passkey_sign_in_enabled),
      updated_at = now(),
      updated_by = app_private.actor_user_id();

  -- Enrol first, then enforce: otherwise the admin locks themselves out with the save.
  if (select second_factor_required from app_private.auth_settings)
     and not app_private.user_has_second_factor(app_public.current_user_id()) then
    raise exception 'Set up a second factor for your own account before requiring one'
      using errcode = 'BL006';
  end if;

  return app_public.current_auth_settings();
end;
$$;

comment on function app_public.update_auth_settings(boolean, boolean, boolean) is 'Saves the login settings; null leaves a setting unchanged. Switching password sign-in off is refused while `passwordSignInBlockers` is not empty; requiring a second factor is refused until the acting admin has one. Requires the `user_manage` permission.';

grant execute on function app_public.update_auth_settings(boolean, boolean, boolean) to ":DB_ROLE_USER";

create or replace function app_public.login_options() returns app_public.login_options
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.password_sign_in_enabled, s.passkey_sign_in_enabled from app_private.auth_settings s;
$$;

comment on function app_public.login_options() is 'Sign-in options for the login screen. Readable without a session.';

grant execute on function app_public.login_options() to ":DB_ROLE_ANON";
grant execute on function app_public.login_options() to ":DB_ROLE_USER";

create or replace function app_private.tg__audit_auth_settings() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.audit_admin('AUTH_SETTINGS_UPDATED', null, null, null,
    jsonb_build_object(
      'passwordSignInEnabled', new.password_sign_in_enabled,
      'secondFactorRequired', new.second_factor_required,
      'passkeySignInEnabled', new.passkey_sign_in_enabled));
  return new;
end;
$$;

comment on function app_private.tg__audit_auth_settings() is 'Records a settings change whoever made it, including the ops CLI, which skips the editor''s checks.';
