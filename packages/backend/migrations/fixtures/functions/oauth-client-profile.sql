create or replace function app_public.current_client()
returns app_public.oauth_client_profile
stable parallel safe
begin atomic
  select p.*
  from app_public.oauth_client_profile p
  where p."clientId" = app_public.current_client_id();
end;

comment on function app_public.current_client() is 'The OAuth client acting on the user''s behalf: the one a delegated access token was issued to, or the app a session was handed off from. Null for a session someone signed in to directly.';

grant execute on function app_public.current_client() to ":DB_ROLE_USER";

create or replace function app_private.tg__remember_deleted_client() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if exists (select 1 from app_public.audit_log where client_id = old."clientId")
    or exists (select 1 from app_public.publish_operation where created_via = old."clientId")
    or exists (select 1 from app_public.publish_operation where applied_via = old."clientId")
    or exists (select 1 from app_public.publish where submitted_via = old."clientId")
    or exists (select 1 from app_public.asset where created_via = old."clientId")
  then
    insert into app_private.deleted_oauth_client (client_id, name)
    values (old."clientId", old.name)
    on conflict (client_id) do update set name = excluded.name, deleted_at = now();
  end if;
  return old;
end;
$$;

comment on function app_private.tg__remember_deleted_client() is 'Keeps the name of a deleted client that audit rows refer to; unreferenced registrations leave nothing behind.';
