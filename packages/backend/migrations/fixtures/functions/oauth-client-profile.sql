create or replace function app_public.current_client()
returns app_public.oauth_client_profile
stable parallel safe
begin atomic
  select p.*
  from app_public.oauth_client_profile p
  where p."clientId" = app_public.current_client_id();
end;

comment on function app_public.current_client() is 'The OAuth client acting on the user''s behalf, or null when the request comes from a first-party session rather than a delegated access token.';

grant execute on function app_public.current_client() to ":DB_ROLE_USER";
