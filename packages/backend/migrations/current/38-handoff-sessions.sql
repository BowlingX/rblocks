alter table app_auth."session"
  add column "grantClientId" text references app_auth."oauthClient" ("clientId") on delete cascade,
  add column "grantSessionId" text references app_auth."session" ("id") on delete cascade,
  add column "grantScope" text,
  add constraint session_grant_shape check (
    ("grantClientId" is null) = ("grantSessionId" is null)
    and ("grantClientId" is null) = ("grantScope" is null)
  );

comment on column app_auth."session"."grantClientId" is 'The application whose grant this session was handed off from; the session ends with that grant. Null for a session someone signed in to directly.';
comment on column app_auth."session"."grantSessionId" is 'The sign-in behind that grant, which native app tokens carry as `grant_sid`. Null for a session someone signed in to directly.';
comment on column app_auth."session"."grantScope" is 'The scopes of the access token the session was handed off from; its permissions never exceed them. Null for a session someone signed in to directly.';

create index session_grant_session_idx on app_auth."session" ("grantSessionId") where "grantSessionId" is not null;
create index session_grant_client_idx on app_auth."session" ("grantClientId") where "grantClientId" is not null;

--!include functions/handoff-sessions.sql

create trigger _200_bound_grant_session
  before insert or update of "expiresAt" on app_auth."session"
  for each row when (new."grantClientId" is not null)
  execute function app_private.tg__bound_grant_session();

-- Rotation revokes the old token together with `rotatedAt`; only a revocation without a successor ends the grant.
create trigger _300_end_grant_sessions_on_revoke
  after update of revoked on app_auth."oauthRefreshToken"
  for each row when (old.revoked is null and new.revoked is not null and new."rotatedAt" is null)
  execute function app_private.tg__end_grant_sessions();

-- A sweep deletes rotated, revoked or expired tokens, whose sessions already ended or expired with them.
create trigger _300_end_grant_sessions_on_delete
  after delete on app_auth."oauthRefreshToken"
  for each row when (old.revoked is null and old."rotatedAt" is null and old."expiresAt" > now())
  execute function app_private.tg__end_grant_sessions();
