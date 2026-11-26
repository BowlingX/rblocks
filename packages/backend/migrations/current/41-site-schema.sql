create table app_private.site_schema (
  id        boolean primary key default true check (id),
  revision  text not null,
  synced_at timestamptz not null default now()
);

comment on table app_private.site_schema is 'The revision of the schemas an app last synced through `syncContentIndexSpec`; a single row.';
comment on column app_private.site_schema.revision is 'The revision the app reported with its spec, or `spec:` and the md5 of the spec when it reported none.';
comment on column app_private.site_schema.synced_at is 'When an app last synced its schemas.';

--!include functions/site-schema.sql
