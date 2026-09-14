-- Deliberately two columns: `icon`, `uri`, `tos`, `policy` come from the client
-- at open registration, so surfacing them would show unreviewed (and possibly
-- attacker-controlled) content to editors who never consented to that client.
create view app_public.oauth_client_profile as
  select "clientId", name
  from app_auth."oauthClient";

comment on view app_public.oauth_client_profile is E'@behavior -query:resource:list -query:resource:connection\nPublic profile of an OAuth client. `name` is chosen by the client at registration and is not verified.';

grant select on app_public.oauth_client_profile to ":DB_ROLE_USER";


--!include functions/oauth-client-profile.sql
