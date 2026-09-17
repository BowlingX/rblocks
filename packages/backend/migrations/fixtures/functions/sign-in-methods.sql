create or replace function app_private.user_has_sign_in_method(p_user_id text) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (select 1 from app_auth."account" a where a."userId" = p_user_id)
      or exists (select 1 from app_auth."passkey" p where p."userId" = p_user_id);
$$;

comment on function app_private.user_has_sign_in_method(text) is 'Whether the user can sign in: a password, a linked identity provider or a passkey. Until then an invitation is pending.';

grant execute on function app_private.user_has_sign_in_method(text) to ":DB_ROLE_USER";

create or replace function app_private.tg__consume_invite_tokens() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.consume_invite_tokens(new."userId");
  return new;
end;
$$;

comment on function app_private.tg__consume_invite_tokens() is 'Spends pending invitation links once the user gains a way to sign in, however it was added.';
