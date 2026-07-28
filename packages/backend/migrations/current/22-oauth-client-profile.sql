-- Deliberately two columns: `icon`, `uri`, `tos`, `policy` come from the client
-- at open registration, so surfacing them would show unreviewed (and possibly
-- attacker-controlled) content to editors who never consented to that client.
create view app_public.oauth_client_profile as
  select "clientId", name
  from app_auth."oauthClient";

comment on view app_public.oauth_client_profile is E'@behavior -query:resource:list -query:resource:connection\nPublic profile of an OAuth client. `name` is chosen by the client at registration and is not verified.';

grant select on app_public.oauth_client_profile to ":DB_ROLE_USER";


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
