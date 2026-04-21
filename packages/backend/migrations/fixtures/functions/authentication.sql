create or replace function app_public.is_authenticated() returns boolean
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.user_id', true), '') is not null;
end;

comment on function app_public.is_authenticated() is 'Returns true if the current session has an authenticated user.';

grant execute on function app_public.is_authenticated() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_id() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.user_id', true), '');
end;

comment on function app_public.current_user_id() is 'Returns the ID of the currently authenticated user, or null if not authenticated.';

grant execute on function app_public.current_user_id() to ":DB_ROLE_USER";

create or replace function app_public.current_user_email() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.email', true), '');
end;

comment on function app_public.current_user_email() is 'Returns the email address of the currently authenticated user, or null if not authenticated.';

grant execute on function app_public.current_user_email() to ":DB_ROLE_USER";

create or replace function app_public.current_user_name() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.name', true), '');
end;

comment on function app_public.current_user_name() is 'Returns the display name of the currently authenticated user, or null if not authenticated.';

grant execute on function app_public.current_user_name() to ":DB_ROLE_USER";

create or replace function app_public.current_user_role() returns text
stable parallel safe
begin atomic
  select nullif(current_setting('jwt.claims.role', true), '');
end;

comment on function app_public.current_user_role() is 'Returns the role of the currently authenticated user (e.g. `user`, `admin`), or null if not authenticated.';

grant execute on function app_public.current_user_role() to ":DB_ROLE_USER";
