create or replace function app_public.revoke_app_access(p_client_id text) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_user_id text := app_private.own_session_user_id();
begin
  if not exists (select 1 from app_public.authorized_app where client_id = p_client_id) then
    return false;
  end if;
  delete from app_auth."oauthConsent" where "userId" = v_user_id and "clientId" = p_client_id;
  if not found then
    perform app_private.revoke_oauth_grant(v_user_id, p_client_id);
    perform app_private.audit_admin('OAUTH_CONSENT_REVOKED', v_user_id, p_client_id, null, null, v_user_id);
  end if;
  return true;
end;
$$;

comment on function app_public.revoke_app_access(text) is 'Revokes an application''s access for the signed-in user: ends its consent, its tokens and its pending authorization codes, and closes its open connections. False when the user has not authorized the application. Requires a signed-in session; a delegated access token cannot call it.';

grant execute on function app_public.revoke_app_access(text) to ":DB_ROLE_USER";
