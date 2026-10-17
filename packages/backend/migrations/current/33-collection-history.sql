create table app_public.collection_item_history (
  id            uuid primary key not null default uuidv7(),
  item_id       uuid not null references app_public.collection_item(id) on delete cascade,
  publish_id    uuid not null,
  action        app_public.publish_history_action not null,
  data          jsonb,
  created_by    text references app_auth."user"(id) on delete set null,
  published_by  text references app_auth."user"(id) on delete set null,
  created_at    timestamptz not null default now()
);

alter table app_public.collection_item_history alter column data set compression lz4;

create index collection_item_history_item_idx on app_public.collection_item_history (item_id, created_at desc, id desc);
create index collection_item_history_publish_idx on app_public.collection_item_history (publish_id);
create index collection_item_history_created_by_idx on app_public.collection_item_history (created_by) where created_by is not null;
create index collection_item_history_published_by_idx on app_public.collection_item_history (published_by) where published_by is not null;

comment on table app_public.collection_item_history is E'@behavior -query:resource:list -query:resource:connection\nThe live versions of a publishable collection item: one entry per applied publish, unpublish or deletion. Read through `CollectionItem.histories`; needs `content_read`.';
comment on constraint collection_item_history_item_id_fkey on app_public.collection_item_history is E'@foreignFieldName histories\n@behavior -manyRelation:resource:list';
comment on column app_public.collection_item_history.publish_id is 'The publish that produced this entry.';
comment on column app_public.collection_item_history.action is '`publish` when the entry made data live, `unpublish` when it took the item offline, including a published deletion.';
comment on column app_public.collection_item_history.data is 'The data that went live. Null for `unpublish` entries.';
comment on column app_public.collection_item_history.created_by is E'@behavior -attribute:select\nThe user who made the change this entry published. Null once the user was deleted. Read through `createdByUser`.';
comment on column app_public.collection_item_history.published_by is E'@behavior -attribute:select\nThe user who submitted the publish. Null once the user was deleted. Read through `publishedByUser`.';

alter table app_public.collection_item_history enable row level security;

create policy collection_item_history_select on app_public.collection_item_history
  for select using ((select app_public.has_permission('content_read')));

grant select on app_public.collection_item_history to ":DB_ROLE_USER";

--!include functions/collection-history.sql
