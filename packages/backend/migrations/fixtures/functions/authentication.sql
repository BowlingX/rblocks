create or replace function app_public.is_authenticated() returns boolean as
$$
select (case
            when nullif(current_setting('jwt.claims.user_id', true), '') != '' then true
            else false end);
$$ language sql stable
                parallel safe;

grant execute on function app_public.is_authenticated() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_id() returns text as
$$
select nullif(current_setting('jwt.claims.user_id', true), '')::text;
$$ language sql stable
                parallel safe;

grant execute on function app_public.current_user_id() to ":DB_ROLE_USER";

create or replace function app_public.current_user_email() returns text as
$$
select nullif(current_setting('jwt.claims.email', true), '')::text;
$$ language sql stable
                parallel safe;

grant execute on function app_public.current_user_email() to ":DB_ROLE_USER";

create or replace function app_public.current_user_name() returns text as
$$
select nullif(current_setting('jwt.claims.name', true), '')::text;
$$ language sql stable
                parallel safe;

grant execute on function app_public.current_user_name() to ":DB_ROLE_USER";

create or replace function app_public.current_user_role() returns text as
$$
select nullif(current_setting('jwt.claims.role', true), '')::text;
$$ language sql stable
                parallel safe;

grant execute on function app_public.current_user_role() to ":DB_ROLE_USER";
