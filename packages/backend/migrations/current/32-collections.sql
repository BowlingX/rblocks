create extension if not exists btree_gin;

create table app_public.collection (
  id          uuid primary key not null default uuidv7(),
  name        text not null unique,
  title_field text not null,
  publishable boolean not null,
  public_read boolean not null,
  sortable    boolean not null,
  parent_field text,
  slug_field  text,
  delete_rules jsonb not null default '[]',
  spec        jsonb not null,
  data_schema jsonb not null default '{}',
  data_schema_hash text not null generated always as (md5(data_schema::text)) stored,
  retired_at  timestamptz,
  created_at  timestamptz not null default now(),

  constraint collection_slug_field_tree check (slug_field is null or parent_field is not null)
);

comment on table app_public.collection is E'@behavior -insert -update -delete\nA collection defined in app code, as last synced through `syncContentIndexSpec`. Retired once the app stops defining it; its items stay.';
comment on column app_public.collection.name is 'The `name` from `defineCollection`; unique.';
comment on column app_public.collection.title_field is 'Top-level item field that names an item.';
comment on column app_public.collection.publishable is 'Whether items go live through the publish flow. Otherwise the draft is live.';
comment on column app_public.collection.public_read is 'Whether live items are readable with `content_read_published`.';
comment on column app_public.collection.sortable is 'Whether items keep a manual order in `orderIndex`.';
comment on column app_public.collection.delete_rules is E'@behavior -attribute:select\nReference fields whose references are removed when the referenced item is deleted, as `{field, target}` entries.';
comment on column app_public.collection.parent_field is 'Top-level reference field naming an item''s parent, which makes the collection a tree. Null for flat collections.';
comment on column app_public.collection.slug_field is 'Top-level text field holding an item''s slug path segment, e.g. `islands` in `travel/islands`. Null for collections without slug paths.';
comment on column app_public.collection.spec is E'@behavior -attribute:select\nThe synced index spec.';
comment on column app_public.collection.data_schema is E'@behavior -attribute:select\nJSON Schema the API validates item writes with.';
comment on column app_public.collection.data_schema_hash is E'@behavior -attribute:select\nVersion of the data schema, for validator caching.';
comment on column app_public.collection.retired_at is 'Set while the app no longer defines the collection; its items are read-only. Null for active collections.';

alter table app_public.collection enable row level security;

create policy collection_select on app_public.collection
  for select using (
    (select app_public.has_permission('content_read'))
    or (public_read and (select app_public.has_permission('content_read_published')))
  );

grant select on app_public.collection to ":DB_ROLE_USER";


create table app_private.index_field (
  id            integer generated always as identity primary key,
  collection_id uuid references app_public.collection(id) on delete cascade,
  document_type text,
  key           text not null,
  kind          text not null check (kind in ('text', 'number', 'boolean', 'time', 'uuid')),
  paths         jsonpath[] not null,
  multiple      boolean not null,
  is_unique     boolean not null,
  retired_at    timestamptz,
  constraint index_field_owner check (num_nonnulls(collection_id, document_type) = 1),
  constraint index_field_unique_scalar
    check (not is_unique or (kind in ('text', 'uuid') and not multiple and collection_id is not null))
);

create unique index index_field_collection_key on app_private.index_field (collection_id, key)
  where retired_at is null and collection_id is not null;
create unique index index_field_document_key on app_private.index_field (document_type, key)
  where retired_at is null and document_type is not null;

comment on table app_private.index_field is 'An indexed field of a collection or of the meta of a document type, derived from an `index` marker: its lax JSONPath locations and value kind. A changed definition retires the row and adds a new one.';


--!include functions/order-keys.sql

create table app_public.collection_item (
  id                    uuid primary key not null default uuidv7(),
  collection_id         uuid not null references app_public.collection(id),
  revision              integer not null default 1,
  data                  jsonb not null,
  published_data        jsonb,
  order_index           text collate "C",
  published_order_index text collate "C",
  created_by            text references app_auth."user"(id) on delete set null,
  updated_by            text references app_auth."user"(id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  published_at          timestamptz,
  deleted_at            timestamptz,
  deleted_by            text references app_auth."user"(id) on delete set null,
  draft_is_live         boolean not null default false,
  path                  ltree,
  sort_path             text collate "C",
  slug_path             text,
  published_path        ltree,
  published_sort_path   text collate "C",
  published_slug_path   text,
  status app_public.document_status generated always as (
    case
      when published_data is null then 'draft'::app_public.document_status
      when deleted_at is null
        and data = published_data
        and order_index is not distinct from published_order_index
        then 'published'::app_public.document_status
      else 'changed'::app_public.document_status
    end
  ) stored,

  constraint collection_item_data_object check (jsonb_typeof(data) = 'object'),
  constraint collection_item_data_size check (pg_column_size(data) <= 1048576),
  constraint collection_item_order_key check (app_private.is_order_key(order_index)),
  constraint collection_item_slug_path_unique unique (collection_id, slug_path) deferrable initially immediate,
  constraint collection_item_published_slug_path_unique unique (collection_id, published_slug_path) deferrable initially immediate
);

comment on table app_public.collection_item is E'@behavior -insert -update -delete -query:resource:list -query:resource:connection\nOne item of a collection, with its draft and live data. Read through `collectionItemsList`.';
comment on constraint collection_item_collection_id_fkey on app_public.collection_item is E'@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on column app_public.collection_item.revision is 'Increases with every saved change; writes pass the revision they started from and fail when it moved on.';
comment on column app_public.collection_item.data is E'@behavior -attribute:select\nDraft data; live in collections without a publish flow. Read through `draftData`, which needs `content_read`.';
comment on column app_public.collection_item.published_data is E'@behavior -attribute:select\nLive data of a publishable collection. Null before the first publish, after unpublish or delete, and in collections without a publish flow. Read through `liveData`.';
comment on column app_public.collection_item.published_at is 'When the item last went live. Null while it is not live; a live item cannot be deleted permanently.';
comment on column app_public.collection_item.order_index is 'Draft fractional order key in sortable collections, compared byte-wise. Null otherwise.';
comment on column app_public.collection_item.published_order_index is 'Live order key of a publishable, sortable collection. Null otherwise.';
comment on column app_public.collection_item.draft_is_live is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nWhether the draft is the live data, as in collections without a publish flow.';
comment on column app_public.collection_item.deleted_at is 'Set when the draft is deleted. In a publishable collection the item stays live until the deletion is published.';
comment on column app_public.collection_item.deleted_by is E'@behavior -attribute:select\nWho deleted the draft. Null while not deleted. Read through `deletedByUser`.';
comment on column app_public.collection_item.path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nDraft tree position: the ids from the root down to the item. Null in flat collections and for deleted items. Read through `draftTreePath`.';
comment on column app_public.collection_item.sort_path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nDraft depth-first order key of a tree collection; each item sorts right before its descendants. Null like `path`.';
comment on column app_public.collection_item.slug_path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nDraft slug path of a tree collection with a slug field, e.g. `travel/islands`, unique per collection. Null like `path`, when the item or an ancestor has no valid slug, or when the path is taken. Read through `draftSlugPath`.';
comment on column app_public.collection_item.published_path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nLive `path` of a publishable tree collection; an item whose live parent is offline is a live root. Null while not live.';
comment on column app_public.collection_item.published_sort_path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nLive `sort_path` of a publishable tree collection. Null while not live.';
comment on column app_public.collection_item.published_slug_path is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nLive slug path of a publishable tree collection. Null while not live, and for live roots with an offline live parent and their descendants.';
comment on constraint collection_item_slug_path_unique on app_public.collection_item is E'@behavior -single\nOne draft item per slug path; deferrable so a refresh can swap paths.';
comment on constraint collection_item_published_slug_path_unique on app_public.collection_item is E'@behavior -single\nOne live item per slug path; deferrable so a publish can swap paths.';
comment on column app_public.collection_item.status is 'Publish state in publishable collections: `draft` until first published, `published` while draft and live data agree, `changed` otherwise (including a pending deletion). Always `draft` without a publish flow.';

alter table app_public.collection_item alter column data set compression lz4;
alter table app_public.collection_item alter column published_data set compression lz4;

create index collection_item_collection_idx on app_public.collection_item (collection_id, id);
create index collection_item_updated_idx on app_public.collection_item (collection_id, updated_at, id);
-- Live $publishedAt pages at 1M items: 50 ms without, 0.5 ms with; publishing 20k items costs 6 % more.
-- Draft sorts stay unindexed (93 ms): an index covering id and deleted_at drew id lookups into skip scans.
create index collection_item_published_at_idx on app_public.collection_item (collection_id, published_at, id)
  where published_at is not null;
create index collection_item_order_idx on app_public.collection_item (collection_id, order_index, id)
  where order_index is not null;
create index collection_item_published_order_idx on app_public.collection_item (collection_id, published_order_index, id)
  where published_order_index is not null;
create index collection_item_tree_idx on app_public.collection_item (collection_id, sort_path, id)
  where sort_path is not null;
create index collection_item_published_tree_idx on app_public.collection_item (collection_id, published_sort_path, id)
  where published_sort_path is not null;
-- Draft $status pages of a rare status at 1M items: 31 to 137 ms without, 2 s sorted by a field; 2 to 9 ms with.
-- Importing 1,000 items costs the same. Over live rows: a deleted item reads `draft`, and the planner took the
-- trash's share for live drafts. With the id: a lookup by id drawn into the index read every item of the status.
create index collection_item_live_status_idx on app_public.collection_item
  (collection_id, (case when deleted_at is null then status end), id);
create index collection_item_created_by_idx on app_public.collection_item (created_by) where created_by is not null;
create index collection_item_updated_by_idx on app_public.collection_item (updated_by) where updated_by is not null;
create index collection_item_deleted_idx on app_public.collection_item (deleted_at) where deleted_at is not null;
create index collection_item_deleted_by_idx on app_public.collection_item (deleted_by) where deleted_by is not null;
create index collection_item_trash_idx on app_public.collection_item (collection_id, deleted_at desc, id desc) where deleted_at is not null;

-- Off the item row: each row rewrite re-inserts every lexeme into GIN.
-- 10k-item subtree rename of 5 KB items: 5 s on the row, 0.6 s here.
create table app_private.collection_item_search (
  item_id               uuid primary key references app_public.collection_item(id) on delete cascade,
  collection_id         uuid not null,
  search_text           tsvector not null default '',
  published_search_text tsvector
);

comment on table app_private.collection_item_search is 'Search vectors of an item''s searchable fields.';
comment on column app_private.collection_item_search.search_text is 'Search vector of the draft.';
comment on column app_private.collection_item_search.published_search_text is 'Search vector of the live data. Null while nothing is live.';

create index collection_item_search_idx on app_private.collection_item_search using gin (collection_id, search_text);
create index collection_item_published_search_idx on app_private.collection_item_search using gin (collection_id, published_search_text)
  where published_search_text is not null;

comment on index app_private.collection_item_search_idx is 'Collection-scoped search; btree_gin intersects the collection with the matched lexemes.';


create table app_private.collection_item_value (
  item_id      uuid not null references app_public.collection_item(id) on delete cascade,
  field_id     integer not null references app_private.index_field(id) on delete cascade,
  uniq         boolean not null default false,
  text_value   text,
  num_value    double precision,
  time_value   timestamptz,
  bool_value   boolean,
  ref_value    uuid,
  in_draft     boolean not null default false,
  in_published boolean not null default false,
  constraint collection_item_value_state check (in_draft or in_published)
) with (fillfactor = 90);

comment on table app_private.collection_item_value is 'Value index of collection items: one row per item, indexed field and value, flagged for draft, live data or both. A single-valued field without a value keeps one all-null row, so sorts reach it.';

-- One row per value serves both states: publishing flips flags, and a unique value
-- belongs to one item across draft and live data.
-- 1M redirects, 1M submissions, 50k posts: lookup 0.5 ms, keyset page 0.5-0.9 ms,
-- filter plus sort 0.7-2.2 ms, common-term search 100 ms, capped count 13 ms, save 2-3 ms, import 8.5k items/s.
create unique index collection_item_value_key on app_private.collection_item_value
  (item_id, field_id, text_value, num_value, time_value, bool_value, ref_value) nulls not distinct;
create index collection_item_value_text_idx on app_private.collection_item_value (field_id, text_value, item_id)
  where text_value is not null;
create index collection_item_value_num_idx on app_private.collection_item_value (field_id, num_value, item_id)
  where num_value is not null;
create index collection_item_value_time_idx on app_private.collection_item_value (field_id, time_value, item_id)
  where time_value is not null;
create index collection_item_value_ref_idx on app_private.collection_item_value (field_id, ref_value, item_id)
  where ref_value is not null;
create index collection_item_value_empty_idx on app_private.collection_item_value (field_id, item_id)
  where num_nulls(text_value, num_value, time_value, bool_value, ref_value) = 5;
create unique index collection_item_value_unique_text on app_private.collection_item_value (field_id, text_value)
  where uniq and text_value is not null;
create unique index collection_item_value_unique_ref on app_private.collection_item_value (field_id, ref_value)
  where uniq and ref_value is not null;

create statistics app_private.collection_item_value_text_stats (mcv, ndistinct)
  on field_id, text_value from app_private.collection_item_value;
create statistics app_private.collection_item_value_num_stats (mcv, ndistinct)
  on field_id, num_value from app_private.collection_item_value;
create statistics app_private.collection_item_value_bool_stats (mcv, ndistinct)
  on field_id, bool_value from app_private.collection_item_value;
-- Without it, empty-value filters estimate a flat 0.5% (100k items, 0.05% empty: 34 ms vs 0.2 ms).
create statistics app_private.collection_item_value_empty_stats (mcv)
  on field_id, (num_nulls(text_value, num_value, time_value, bool_value, ref_value)) from app_private.collection_item_value;

--!include functions/collection-tree.sql

--!include functions/collection-delete-rules.sql

--!include functions/content-filter.sql

--!include functions/collection-index.sql

create trigger _100_collection_item_search_insert
  after insert on app_public.collection_item
  referencing new table as inserted
  for each statement
  execute function app_private.tg__collection_item_search_insert();

create trigger _100_collection_item_search_update
  after update of data on app_public.collection_item
  for each row
  when (old.data is distinct from new.data)
  execute function app_private.tg__collection_item_search_update();

alter table app_public.collection_item enable row level security;

create policy collection_item_select on app_public.collection_item
  for select using (
    (select app_public.has_permission('content_read'))
    or (
      (select app_public.has_permission('content_read_published'))
      and (
        (published_data is not null
          and collection_id = any ((select app_private.public_collection_ids(true))::uuid[]))
        or (deleted_at is null
          and collection_id = any ((select app_private.public_collection_ids(false))::uuid[]))
      )
    )
  );

create policy content_ref_select on app_public.content_ref
  for select using (
    (select app_public.has_permission('content_read'))
    or (
      in_published
      and (select app_public.has_permission('content_read_published'))
      and (source_item_id is null or exists (
        select 1 from app_public.collection_item i where i.id = source_item_id
      ))
    )
  );

grant select on app_public.collection_item to ":DB_ROLE_USER";

alter table app_public.content_ref
  add constraint content_ref_source_item_fkey
    foreign key (source_item_id) references app_public.collection_item(id) on delete cascade,
  add constraint content_ref_item_fkey
    foreign key (item_id) references app_public.collection_item(id) on delete cascade;

comment on constraint content_ref_source_item_fkey on app_public.content_ref is E'@foreignFieldName references';
comment on constraint content_ref_item_fkey on app_public.content_ref is E'@foreignFieldName usages';

--!include functions/collection-items.sql

--!include functions/collection-writes.sql

--!include functions/collection-publish.sql

--!include functions/collection-query.sql

--!include functions/collection-refs.sql
