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

create or replace function app_private.current_actor_json() returns json
stable parallel safe
begin atomic
  select json_build_object(
    'id', current_setting('jwt.claims.user_id', true),
    'email', current_setting('jwt.claims.email', true),
    'name', current_setting('jwt.claims.name', true),
    'role', current_setting('jwt.claims.role', true),
    'permissions', current_setting('jwt.claims.permissions', true)
  );
end;

comment on function app_private.current_actor_json() is 'JSON actor envelope (id/email/name/role/permissions from jwt.claims) handed to worker jobs that act on behalf of the current user (forceReloadRoom, cleanupSymbolReferences).';

grant execute on function app_private.current_actor_json() to ":DB_ROLE_USER";

create type app_public.permission as enum (
  'content_read', 'content_write', 'content_read_published',
  'document_publish', 'publish_read', 'audit_read',
  'asset_read', 'asset_write'
);

comment on type app_public.permission is 'Catalogue of application permissions enforced by RLS policies and SQL functions. The single source of truth — exposed through GraphQL so the frontend consumes it from the generated schema. Underscore-separated (resource_action) to satisfy GraphQL enum naming.';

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

create or replace function app_public.has_permission(p_permission app_public.permission) returns boolean
stable parallel safe
begin atomic
  select p_permission = any(app_public.current_user_permissions());
end;

comment on function app_public.has_permission(app_public.permission) is 'Returns true if the current session holds the named permission (e.g. `document_publish`).';

grant execute on function app_public.has_permission(app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_public.has_permission(app_public.permission) to ":DB_ROLE_ANON";

create or replace function app_private.can_read_content() returns boolean
stable parallel safe
begin atomic
  select array['content_read', 'content_read_published']::app_public.permission[]
      && app_public.current_user_permissions();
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

create or replace function app_private.assert_content_write() returns void as $$
begin
  perform app_private.assert_permission('content_write');
end;
$$ language plpgsql stable security definer;

grant execute on function app_private.assert_content_write() to ":DB_ROLE_USER";
