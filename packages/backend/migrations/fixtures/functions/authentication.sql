create or replace function app_public.is_authenticated() returns boolean
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.user_id', true), '') is not null;
end;

comment on function app_public.is_authenticated() is 'Returns true if the current session has an authenticated user.';

grant execute on function app_public.is_authenticated() to ":DB_ROLE_USER";
grant execute on function app_public.is_authenticated() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_id() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.user_id', true), '');
end;

comment on function app_public.current_user_id() is 'Returns the ID of the currently authenticated user, or null if not authenticated.';

grant execute on function app_public.current_user_id() to ":DB_ROLE_USER";
grant execute on function app_public.current_user_id() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_email() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.email', true), '');
end;

comment on function app_public.current_user_email() is 'Returns the email address of the currently authenticated user, or null if not authenticated.';

grant execute on function app_public.current_user_email() to ":DB_ROLE_USER";
grant execute on function app_public.current_user_email() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_name() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.name', true), '');
end;

comment on function app_public.current_user_name() is 'Returns the display name of the currently authenticated user, or null if not authenticated.';

grant execute on function app_public.current_user_name() to ":DB_ROLE_USER";
grant execute on function app_public.current_user_name() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_role() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.role', true), '');
end;

comment on function app_public.current_user_role() is 'Returns the role of the currently authenticated user (e.g. `user`, `admin`), or null if not authenticated.';

grant execute on function app_public.current_user_role() to ":DB_ROLE_USER";
grant execute on function app_public.current_user_role() to ":DB_ROLE_ANON";

create or replace function app_public.current_client_id() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.client_id', true), '');
end;

comment on function app_public.current_client_id() is 'Returns the OAuth client acting on the user''s behalf: the one a delegated access token was issued to, or the app a session was handed off from. Null for a session someone signed in to directly.';

grant execute on function app_public.current_client_id() to ":DB_ROLE_USER";
grant execute on function app_public.current_client_id() to ":DB_ROLE_ANON";

create or replace function app_private.own_session_user_id() returns text
language plpgsql stable set search_path = pg_catalog, public as $$
declare
  v_user_id text := app_public.current_user_id();
begin
  if v_user_id is null or app_public.current_client_id() is not null then
    raise exception 'Only a person''s own signed-in session can do this'
      using errcode = 'insufficient_privilege';
  end if;
  return v_user_id;
end;
$$;

comment on function app_private.own_session_user_id() is 'The user of a session someone signed in to directly. Raises for anonymous callers, for OAuth tokens, delegated or not, and for sessions handed off from an application, so an application cannot act on the account itself.';

grant execute on function app_private.own_session_user_id() to ":DB_ROLE_USER";

create or replace function app_public.current_grantable_scopes() returns text[]
stable parallel safe
begin atomic
  select string_to_array(nullif(current_setting('jwt.claims.grantable_scopes', true), ''), ' ');
end;

comment on function app_public.current_grantable_scopes() is 'The OAuth scopes the caller could hold through its current client: a person''s role within what the client may request, or a machine client''s grant. Null outside bearer requests.';

grant execute on function app_public.current_grantable_scopes() to ":DB_ROLE_USER";

create or replace function app_private.current_actor_json() returns json
stable parallel safe
begin atomic
  select json_build_object(
    'id', current_setting('jwt.claims.user_id', true),
    'email', current_setting('jwt.claims.email', true),
    'name', current_setting('jwt.claims.name', true),
    'role', current_setting('jwt.claims.role', true),
    'permissions', current_setting('jwt.claims.permissions', true),
    'clientId', nullif(current_setting('jwt.claims.client_id', true), '')
  );
end;

comment on function app_private.current_actor_json() is 'Actor envelope for worker jobs that act on behalf of the current user.';

grant execute on function app_private.current_actor_json() to ":DB_ROLE_USER";

create type app_public.permission as enum (
  'content_read', 'content_write', 'content_read_published',
  'document_publish', 'publish_read', 'audit_read',
  'asset_read', 'asset_write', 'user_manage', 'schema_sync'
);

comment on type app_public.permission is 'Catalogue of application permissions. Each value names a resource and the action it allows, as `resource_action`.';

create or replace function app_public.current_user_permissions() returns app_public.permission[]
stable parallel safe
begin atomic
  select coalesce(
    array(
      select token::app_public.permission
      from unnest(
        string_to_array(nullif(current_setting('jwt.claims.permissions', true), ''), ' ')
      ) as token
      where token = any(enum_range(null::app_public.permission)::text[])
    ),
    '{}'::app_public.permission[]
  );
end;

comment on function app_public.current_user_permissions() is 'Returns the effective application permission set of the current session (e.g. `{document_publish, publish_read}`), or empty if none. Non-application tokens carried in the session are filtered out.';

grant execute on function app_public.current_user_permissions() to ":DB_ROLE_USER";
grant execute on function app_public.current_user_permissions() to ":DB_ROLE_ANON";

-- RLS policies must call this wrapped in a scalar subquery; `using ((select
-- app_public.has_permission('x')))`. It inlines to a GUC parse, and unwrapped the
-- planner re-evaluates that for every row of every scan. The subquery makes it a
-- one-time InitPlan, which is exact here because the result does not depend on the row.
-- Reads the claim itself: current_user_permissions scans pg_enum and, called from
-- functions with their own search_path, re-plans on every call.
create or replace function app_public.has_permission(p_permission app_public.permission) returns boolean
stable parallel safe
begin atomic
  select coalesce(
    p_permission::text = any(string_to_array(nullif(current_setting('jwt.claims.permissions', true), ''), ' ')),
    false
  );
end;

comment on function app_public.has_permission(app_public.permission) is 'Returns true if the current session holds the named permission (e.g. `document_publish`).';

grant execute on function app_public.has_permission(app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_public.has_permission(app_public.permission) to ":DB_ROLE_ANON";

create or replace function app_private.can_read_content() returns boolean
stable parallel safe
begin atomic
  select coalesce(
    array['content_read', 'content_read_published']
      && string_to_array(nullif(current_setting('jwt.claims.permissions', true), ''), ' '),
    false
  );
end;

comment on function app_private.can_read_content() is 'True if the session can read content — drafts (content_read) or published-only (content_read_published). Used by select RLS on tables both the editor and the public renderer read. Private so it is not exposed as a GraphQL query field.';

grant execute on function app_private.can_read_content() to ":DB_ROLE_USER";

create or replace function app_private.assert_permission(p_permission app_public.permission) returns void as $$
begin
  if not app_public.is_authenticated() then
    raise exception 'Permission denied: authentication required'
      using errcode = 'invalid_authorization_specification';
  end if;
  if not app_public.has_permission(p_permission) then
    raise exception 'Permission denied: % permission required', p_permission
      using errcode = 'insufficient_privilege';
  end if;
end;
$$ language plpgsql stable security definer;

grant execute on function app_private.assert_permission(app_public.permission) to ":DB_ROLE_USER";


-- Raises rather than returning false, so a caller missing the permission is told
-- instead of reading a filtered-to-empty result as "there is nothing here".
-- Callable from a WHERE clause, which `assert_permission` (returning void) is not.
create or replace function app_private.require_permission(p_permission app_public.permission) returns boolean
language plpgsql stable as $$
begin
  perform app_private.assert_permission(p_permission);
  return true;
end;
$$;

comment on function app_private.require_permission(app_public.permission) is 'Boolean form of `assert_permission`, for gating a view or a query predicate.';

grant execute on function app_private.require_permission(app_public.permission) to ":DB_ROLE_USER";

create or replace function app_private.assert_content_write() returns void as $$
begin
  perform app_private.assert_permission('content_write');
end;
$$ language plpgsql stable security definer;

grant execute on function app_private.assert_content_write() to ":DB_ROLE_USER";
