create or replace function app_private.oauth_client_kind(
  p_metadata jsonb,
  p_grant_types jsonb
) returns app_public.oauth_client_kind
language sql immutable as $$
  select case
    when not coalesce(p_metadata @> '{"provisioned": true}', false) then 'self_registered'
    when coalesce(p_grant_types @> '["urn:ietf:params:oauth:grant-type:token-exchange"]', false) then 'resource_server'
    when coalesce(p_grant_types @> '["client_credentials"]', false) then 'machine'
    else 'app'
  end::app_public.oauth_client_kind;
$$;

grant execute on function app_private.oauth_client_kind(jsonb, jsonb) to ":DB_ROLE_USER";

create or replace function app_private.oauth_client_session_handoff(
  p_metadata jsonb,
  p_grant_types jsonb,
  p_application_type text
) returns boolean
language sql immutable as $$
  select case
    when app_private.oauth_client_kind(p_metadata, p_grant_types) = 'app' and p_application_type = 'native'
      then coalesce(p_metadata @> '{"sessionHandoff": true}', false)
  end;
$$;

comment on function app_private.oauth_client_session_handoff(jsonb, jsonb, text) is 'Whether a client may trade its access token for a session in its web views. Null for clients that cannot: everything but provisioned native app clients.';

grant execute on function app_private.oauth_client_session_handoff(jsonb, jsonb, text) to ":DB_ROLE_USER";
