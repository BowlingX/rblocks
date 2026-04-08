drop table if exists app_public.document;

create table app_public.document (
   id uuid primary key not null default uuidv7(),
   data bytea not null,
   created_at timestamp not null default now(),
   updated_at timestamp not null default now()
);


grant select on table app_public.document to ":DB_ROLE_ANON";
grant select, insert(id, data, created_at), update (data, updated_at), delete on table app_public.document to ":DB_ROLE_USER";
