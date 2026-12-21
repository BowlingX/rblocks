create table app_public.cache_change (
  id         bigint generated always as identity primary key,
  topic      text not null,
  event      text not null,
  subject_id uuid,
  items      uuid[],
  created_at timestamptz not null default now()
);

create index cache_change_created_at_idx on app_public.cache_change (created_at);

comment on table app_public.cache_change is E'@behavior -insert -update -delete -single -query:resource:list -query:resource:connection\nA change to published content that the site''s caches depend on, other than a publish. Kept for a day, so an app that lost its subscription replays what it missed through `cacheChangesSinceList`.';
comment on column app_public.cache_change.id is 'Orders the changes as they happened.';
comment on column app_public.cache_change.topic is 'The subscription topic that announced the change: `document_variant:all`, `asset:published`, `document_index:changed` or `collection:changed`.';
comment on column app_public.cache_change.event is 'The announced event, such as `update`, `delete`, `window` or `reindex`.';
comment on column app_public.cache_change.subject_id is 'The changed variant, asset or collection. Null for a document reindex.';
comment on column app_public.cache_change.items is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nThe changed items of a collection; read through `itemIds`.';
comment on column app_public.cache_change.created_at is 'When the change went live, at the end of its transaction.';

alter table app_public.cache_change enable row level security;

create policy cache_change_select on app_public.cache_change
  for select using ((select app_private.can_read_content()));

grant select on table app_public.cache_change to ":DB_ROLE_USER";

--!include functions/cache-changes.sql

create constraint trigger _900_date_at_commit
  after insert on app_public.cache_change
  deferrable initially deferred
  for each row execute function app_private.tg__date_at_commit('created_at');

-- Settings columns only, as for `document_variant:doc:*`. Global channel: no
-- `status` (publishChanged covers publish apply) and only rows the
-- published-only select policy exposes, so drafts never leak ids.
create trigger _900_cache_change_variant_insert
  after insert on app_public.document_variant
  for each row when (new.status in ('published', 'changed'))
  execute function app_private.tg__cache_change('document_variant:all', 'create');
create trigger _900_cache_change_variant_update
  after update of start_at, end_at, display_name, order_index
  on app_public.document_variant
  for each row when (old.status in ('published', 'changed') or new.status in ('published', 'changed'))
  execute function app_private.tg__cache_change('document_variant:all', 'update');
create trigger _900_cache_change_variant_delete
  after delete on app_public.document_variant
  for each row when (old.status in ('published', 'changed'))
  execute function app_private.tg__cache_change('document_variant:all', 'delete');
