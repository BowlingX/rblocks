create type app_public.actor_kind as enum ('user', 'machine');

comment on type app_public.actor_kind is '`machine` for an OAuth machine client acting as itself, `user` for a person.';

create view app_public.user_profile as
  select id, name, image,
    (case when role = 'service' then 'machine' else 'user' end)::app_public.actor_kind as kind
  from app_auth."user";

comment on view app_public.user_profile is E'@behavior -query:resource:list -query:resource:connection\nPublic profile of a referenced user.';
comment on column app_public.user_profile.kind is E'@notNull\nWhether the profile is a person or a machine client; a machine client''s profile carries the client''s name.';

grant select on app_public.user_profile to ":DB_ROLE_USER";


--!include functions/user-profile.sql
