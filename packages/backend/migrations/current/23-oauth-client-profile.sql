create table app_private.deleted_oauth_client (
  client_id  text primary key,
  name       text,
  deleted_at timestamptz not null default now()
);

comment on table app_private.deleted_oauth_client is 'The last name of deleted OAuth clients that audit rows still refer to, so the timeline can name them.';

-- Deliberately two columns: `icon`, `uri`, `tos`, `policy` come from the client
-- at open registration, so surfacing them would show unreviewed (and possibly
-- attacker-controlled) content to editors who never consented to that client.
create view app_public.oauth_client_profile as
  select "clientId", name
  from app_auth."oauthClient"
  union all
  select d.client_id, d.name
  from app_private.deleted_oauth_client d
  where not exists (select 1 from app_auth."oauthClient" c where c."clientId" = d.client_id);

comment on view app_public.oauth_client_profile is E'@behavior -query:resource:list -query:resource:connection\nPublic profile of an OAuth client, including deleted clients the audit log still refers to. `name` is chosen by the client at registration and is not verified.';

grant select on app_public.oauth_client_profile to ":DB_ROLE_USER";


--!include functions/oauth-client-profile.sql

create trigger _900_remember_deleted_client
  after delete on app_auth."oauthClient"
  for each row execute function app_private.tg__remember_deleted_client();
