create or replace function app_private.user_has_sign_in_method(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (select 1 from app_auth."account" a where a."userId" = p_user_id)
      or exists (select 1 from app_auth."passkey" p where p."userId" = p_user_id);
$$;

comment on function app_private.user_has_sign_in_method(text) is 'Whether the user can sign in: a password, a linked identity provider or a passkey. Until then an invitation is pending.';

grant execute on function app_private.user_has_sign_in_method(text) to ":DB_ROLE_USER";

create or replace function app_private.keeps_sign_in_method(p_user_id text, p_unlinked_account_id text)
returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
      select 1
      from app_auth."account" a
      join app_auth."ssoProvider" p on p."providerId" = a."providerId" and p."enabled"
      where a."userId" = p_user_id and a."id" <> p_unlinked_account_id
    )
    or (
      (select password_sign_in_enabled from app_private.auth_settings)
      and exists (
        select 1 from app_auth."account" a
        where a."userId" = p_user_id and a."providerId" = 'credential'
          and a."id" <> p_unlinked_account_id
      )
    )
    or (
      (select passkey_sign_in_enabled from app_private.auth_settings)
      and exists (select 1 from app_auth."passkey" k where k."userId" = p_user_id)
    );
$$;

comment on function app_private.keeps_sign_in_method(text, text) is 'Whether the user can still sign in without the given account: through an enabled identity provider, a password while password sign-in is on, or a passkey while passkey sign-in is on.';

grant execute on function app_private.keeps_sign_in_method(text, text) to ":DB_ROLE_USER";

create or replace function app_private.tg__consume_invite_tokens() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.consume_invite_tokens(new."userId");
  return new;
end;
$$;

comment on function app_private.tg__consume_invite_tokens() is 'Spends pending invitation links once the user gains a way to sign in, however it was added.';
