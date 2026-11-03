create or replace function app_private.tg__bound_grant_session() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_grant_expires_at timestamptz;
begin
  select r."expiresAt" into v_grant_expires_at
    from app_auth."oauthRefreshToken" r
   where r."userId" = new."userId" and r."clientId" = new."grantClientId"
     and r."sessionId" = new."grantSessionId"
     and r.revoked is null and r."expiresAt" > now()
   order by r."expiresAt" desc
   limit 1
   for share;
  if v_grant_expires_at is null and TG_OP = 'INSERT' then
    raise exception 'The grant this session continues has ended'
      using errcode = 'insufficient_privilege', constraint = 'session_grant_live';
  end if;
  new."expiresAt" := least(new."expiresAt", coalesce(v_grant_expires_at, old."expiresAt"));
  return new;
end;
$$;

comment on function app_private.tg__bound_grant_session() is 'Keeps a handed-off session within its grant: refuses one whose grant holds no live refresh token, and never lets it outlast that token, so it expires with a grant the app stopped refreshing. The token is locked for share, so a concurrent revocation either waits and then ends the session, or is seen here.';

create or replace function app_private.tg__end_grant_sessions() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  delete from app_auth."session" s
   using ended e
   where s."grantSessionId" = e."sessionId"
     and s."grantClientId" = e."clientId"
     and s."userId" = e."userId"
     -- Rotation revokes the old token before it inserts its successor; only a revocation without one ends the grant.
     and (TG_OP = 'DELETE' or (e.revoked is not null and e."rotatedAt" is null))
     and not exists (
       select 1 from app_auth."oauthRefreshToken" r
        where r."sessionId" = e."sessionId" and r."clientId" = e."clientId"
          and r."userId" = e."userId" and r.revoked is null and r."expiresAt" > now()
     );
  return null;
end;
$$;

comment on function app_private.tg__end_grant_sessions() is 'Ends the sessions handed off from a grant once it holds no live refresh token: after a revocation, after reuse tore down the token family, or when its tokens are deleted with the user or the application.';
