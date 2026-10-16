create or replace function app_private.own_session_user_id() returns text
language plpgsql stable set search_path = pg_catalog, public as $$
declare
  v_user_id text := app_public.current_user_id();
begin
  if v_user_id is null then
    raise exception 'Permission denied: authentication required'
      using errcode = 'invalid_authorization_specification';
  end if;
  if app_public.current_client_id() is not null then
    raise exception 'Only a signed-in session can manage authorized apps'
      using errcode = 'insufficient_privilege';
  end if;
  return v_user_id;
end;
$$;

comment on function app_private.own_session_user_id() is 'The signed-in user of a first-party session. Raises for anonymous callers and for delegated access tokens, so an application cannot list or revoke the user''s other applications.';

grant execute on function app_private.own_session_user_id() to ":DB_ROLE_USER";

create or replace function app_public.revoke_app_access(p_client_id text) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_user_id text := app_private.own_session_user_id();
begin
  delete from app_auth."oauthConsent" where "userId" = v_user_id and "clientId" = p_client_id;
  if found then
    return true;
  end if;
  if not exists (
    select 1 from app_auth."oauthRefreshToken"
     where "userId" = v_user_id and "clientId" = p_client_id
       and revoked is null and "expiresAt" > now()
  ) then
    return false;
  end if;
  perform app_private.revoke_oauth_grant(v_user_id, p_client_id);
  perform app_private.audit_admin('OAUTH_CONSENT_REVOKED', v_user_id, p_client_id, null, null, v_user_id);
  return true;
end;
$$;

comment on function app_public.revoke_app_access(text) is 'Revokes an application''s access for the signed-in user: ends its consent, its tokens and its pending authorization codes, and closes its open connections. False when the user has not authorized the application. Requires a signed-in session; a delegated access token cannot call it.';

grant execute on function app_public.revoke_app_access(text) to ":DB_ROLE_USER";
