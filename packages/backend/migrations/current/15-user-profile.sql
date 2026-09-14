create view app_public.user_profile as
  select id, name, image
  from app_auth."user";

comment on view app_public.user_profile is E'@behavior -query:resource:list -query:resource:connection\nPublic profile of a referenced user.';

grant select on app_public.user_profile to ":DB_ROLE_USER";


--!include functions/user-profile.sql
