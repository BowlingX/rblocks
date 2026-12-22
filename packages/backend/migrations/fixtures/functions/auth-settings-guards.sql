create or replace function app_private.user_is_banned(p_banned boolean, p_ban_expires timestamptz) returns boolean
language sql stable as $$
  select coalesce(p_banned, false) and (p_ban_expires is null or p_ban_expires > now());
$$;

comment on function app_private.user_is_banned(boolean, timestamptz) is 'Whether a ban is in force right now: set and either permanent or not yet expired.';

-- Function execute is checked against the caller even inside a view, so
-- `managed_user` needs this granted.
grant execute on function app_private.user_is_banned(boolean, timestamptz) to ":DB_ROLE_USER";

create or replace function app_private.account_signs_in(p_provider_id text, p_email text) returns boolean
language sql stable set search_path = pg_catalog, public as $$
  select case
    when p_provider_id = 'credential' then (select password_sign_in_enabled from app_private.auth_settings)
    else exists (
      select 1 from app_auth."ssoProvider" p
      where p."providerId" = p_provider_id and p.enabled
        -- Sign-in takes the domain after the last '@' and refuses one the provider does not list.
        and (
          jsonb_array_length(p."allowedDomains") = 0
          or exists (
            select 1 from jsonb_array_elements_text(p."allowedDomains") d
            where lower(d) = lower(substring(p_email from '[^@]*$'))
          )
        )
    )
  end;
$$;

comment on function app_private.account_signs_in(text, text) is 'Whether an account of this provider lets a user with this email sign in: a password while password sign-in is on, or an enabled identity provider that allows the email domain.';

create or replace function app_private.password_sign_in_blockers() returns app_public.password_sign_in_blocker[]
language sql stable security definer set search_path = pg_catalog, public as $$
  select array_remove(array[
    case when not exists (select 1 from app_auth."ssoProvider" p where p.enabled)
      then 'no_enabled_provider'::app_public.password_sign_in_blocker end,
    case when not exists (
      select 1
      from app_auth."user" u
      join app_auth."account" a on a."userId" = u.id
      where u.role = 'admin' and not app_private.user_is_banned(u.banned, u."banExpires")
        and a."providerId" <> 'credential' and app_private.account_signs_in(a."providerId", u.email)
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
  -- Guarded changes queue on the settings row, so each check sees the changes committed before it.
  perform 1 from app_private.auth_settings for update;
  perform app_private.assert_password_sign_in_safe();
  return null;
end;
$$;

create or replace function app_private.user_has_second_factor(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
    select 1 from app_auth."user" u where u.id = p_user_id and coalesce(u."twoFactorEnabled", false)
  ) or exists (
    select 1
    from app_private.auth_settings s
    join app_auth."passkey" k on k."userId" = p_user_id
    where s.passkey_sign_in_enabled
  );
$$;

comment on function app_private.user_has_second_factor(text) is 'Whether the user has an authenticator app or, while passkey sign-in is on, a passkey.';

grant execute on function app_private.user_has_second_factor(text) to ":DB_ROLE_CLIENT";

create or replace function app_private.second_factor_enforced(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select s.second_factor_required
     and exists (
       select 1 from app_auth."account" a
       where a."userId" = p_user_id and a."providerId" = 'credential'
     )
  from app_private.auth_settings s;
$$;

comment on function app_private.second_factor_enforced(text) is 'Whether this user has to keep a second factor. Accounts without a password are exempt: their identity provider owns multi-factor authentication.';

grant execute on function app_private.second_factor_enforced(text) to ":DB_ROLE_CLIENT";

create or replace function app_private.second_factor_pending(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select app_private.second_factor_enforced(p_user_id)
     and not app_private.user_has_second_factor(p_user_id);
$$;

comment on function app_private.second_factor_pending(text) is 'Whether enforcement blocks this user until they enrol a second factor.';

grant execute on function app_private.second_factor_pending(text) to ":DB_ROLE_CLIENT";

create or replace function app_private.password_needs_passkey(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select app_private.second_factor_enforced(p_user_id)
     and app_private.user_has_second_factor(p_user_id)
     and not exists (
       select 1 from app_auth."user" u where u.id = p_user_id and coalesce(u."twoFactorEnabled", false)
     );
$$;

comment on function app_private.password_needs_passkey(text) is 'Whether this user''s password alone may not sign them in: a second factor is enforced and a passkey is the only one they have.';

grant execute on function app_private.password_needs_passkey(text) to ":DB_ROLE_CLIENT";
