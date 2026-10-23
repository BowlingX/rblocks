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
