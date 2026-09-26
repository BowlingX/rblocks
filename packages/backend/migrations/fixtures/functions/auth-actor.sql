create or replace function app_private.actor_user_id() returns text
language sql stable security definer set search_path = pg_catalog, public as $$
  select u.id from app_auth."user" u where u.id = app_public.current_user_id();
$$;

comment on function app_private.actor_user_id() is 'The acting user''s row id, a machine client''s service identity included, or null when the actor holds no account, as for the ops CLI. For columns that reference `app_auth."user"`.';
