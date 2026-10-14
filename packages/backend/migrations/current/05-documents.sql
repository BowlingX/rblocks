-- Ahead of every table: the tree search_text generated columns call search_vector.
--!include functions/search-query.sql

create type app_private.search_entry as (
  path     jsonpath,
  weight   "char",
  richtext boolean
);

comment on type app_private.search_entry is 'One searchable path of a search spec: a lax JSONPath, its weight, and whether it selects richtext, indexed by its text nodes.';

create type app_private.search_leaf as (
  weight "char",
  body   text
);

comment on type app_private.search_leaf is 'One text value a search entry selected, with the entry''s weight.';

create table app_private.search_spec (
  owner_kind text not null check (owner_kind in ('component', 'document', 'collection')),
  owner_name text not null,
  entries    app_private.search_entry[] not null,
  updated_at timestamptz not null default now(),
  primary key (owner_kind, owner_name)
);

comment on table app_private.search_spec is 'Searchable paths of one component type, document type or collection, synced through `sync_index_spec`.';

--!include functions/index-spec.sql


create type app_public.document_status as enum (
  'draft', 'published', 'changed'
);

create table app_public.document (
  id         uuid primary key not null default uuidv7(),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table app_public.document is 'A page or symbol''s identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes.';
comment on column app_public.document.deleted_at is 'Set when the document is orphaned (no longer referenced by any tree node). The content is retained and restorable.';
create index document_deleted_at_idx on app_public.document (deleted_at) where deleted_at is not null;

alter table app_public.document enable row level security;

create policy document_select on app_public.document
  for select using ((select app_private.can_read_content()));

create policy document_insert on app_public.document
  for insert with check ((select app_public.has_permission('content_write')));

create policy document_update on app_public.document
  for update using ((select app_public.has_permission('content_write')));

create policy document_delete on app_public.document
  for delete using ((select app_public.has_permission('content_write')));

grant select, insert(id, created_at), update(updated_at), delete on table app_public.document to ":DB_ROLE_USER";

create type app_public.publish_history_action as enum (
  'publish', 'unpublish'
);


create table app_public.document_variant (
  id                    uuid primary key not null default uuidv7(),
  document_id           uuid not null references app_public.document(id) on delete cascade,
  display_name          text not null,
  start_at              timestamptz,
  end_at                timestamptz,
  order_index           text collate "C" not null default 'a0',
  data                  bytea not null,
  current_content       jsonb,
  current_metadata      jsonb,
  content_hash          text,
  published_data        jsonb,
  published_metadata    jsonb,
  published_at          timestamptz,
  published_by          text references app_auth."user"(id) on delete set null,
  status                app_public.document_status not null default 'draft',
  search_text           tsvector not null default '',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint document_variant_window_check
    check (start_at is null or end_at is null or start_at < end_at)
);

create index document_variant_search_text_gin_idx
  on app_public.document_variant using gin (search_text);

create index document_variant_resolver_idx
  on app_public.document_variant (document_id, order_index desc, start_at desc, id)
  where status in ('published', 'changed');

-- Serves baseline_variant_id: the resolver index above is partial and doesn't
-- cover draft-only documents. Measured on 20k documents: 34.7s without this, 282ms with it.
create index document_variant_baseline_idx
  on app_public.document_variant (document_id, order_index, id);

comment on table app_public.document_variant is E'@behavior -insert -update -delete\nA scheduled (time-windowed) variant of a document. Every document has at least one variant; the "baseline" is the one with the lowest `orderIndex`.';
comment on column app_public.document_variant.order_index is 'Fractional index string for sibling ordering; higher key = higher priority at resolution time. The lowest-`orderIndex` row is the baseline variant.';
comment on constraint document_variant_window_check on app_public.document_variant is 'A window with start_at >= end_at would never serve (end_at is exclusive).';
-- PostGraphile V5 attribute behaviors need the `attribute:` scope to expose document_id for filtering/ordering.
comment on column app_public.document_variant.document_id is E'@behavior +attribute:filterBy +attribute:orderBy';
comment on column app_public.document_variant.content_hash is E'@behavior -attribute:select\nsha256 of canonical `JSON` of (`current_content` + `current_metadata`). Used for the publishing pipeline.';
comment on column app_public.document_variant.search_text is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nSearch vector over the draft''s searchable metadata fields and component props. Server-side only.';

comment on column app_public.document_variant.data is E'@behavior -attribute:select\nGC-compacted Yjs binary of the live editing state. Read by Hocuspocus via direct SQL and by the gated resolvedDocument resolver — never selected as a GraphQL field.';
comment on column app_public.document_variant.current_content is E'@behavior -attribute:select\nDraft static content. Served only through the permission-gated resolvedDocument resolver, never as a raw field.';
comment on column app_public.document_variant.current_metadata is E'@behavior -attribute:select\nDraft metadata snapshot. Served only through the gated resolvedDocument resolver.';

alter table app_public.document_variant enable row level security;

create policy document_variant_select_published on app_public.document_variant
  for select using (
    (select app_public.has_permission('content_read'))
    or (status in ('published', 'changed') and (select app_public.has_permission('content_read_published')))
  );
create policy document_variant_insert on app_public.document_variant
  for insert with check ((select app_public.has_permission('content_write')));
create policy document_variant_update on app_public.document_variant
  for update using ((select app_public.has_permission('content_write')));
create policy document_variant_delete on app_public.document_variant
  for delete using ((select app_public.has_permission('content_write')));

grant select,
      insert (id, document_id, display_name, start_at, end_at,
              order_index, data, current_content, current_metadata,
              content_hash, created_at),
      update (display_name, start_at, end_at, order_index,
              data, current_content, current_metadata,
              content_hash, updated_at, status,
              published_data, published_metadata,
              published_at, published_by),
      delete
      on table app_public.document_variant to ":DB_ROLE_USER";


create type app_public.reference_kind as enum ('symbol', 'asset', 'link', 'item');

comment on type app_public.reference_kind is 'What content references: a `symbol` it embeds, an `asset` it places, a document it has a `link` to, or a collection `item`.';

-- The asset and collection item foreign keys follow their tables in 17-assets.sql and 32-collections.sql.
create table app_public.content_ref (
  id             uuid primary key not null default uuidv7(),
  variant_id     uuid references app_public.document_variant(id) on delete cascade,
  source_item_id uuid,
  kind           app_public.reference_kind not null,
  asset_id       uuid,
  document_id    uuid,
  item_id        uuid,
  in_draft       boolean not null default false,
  in_published   boolean not null default false,

  constraint content_ref_unique
    unique nulls not distinct (variant_id, source_item_id, kind, asset_id, document_id, item_id),
  constraint content_ref_document_fkey
    foreign key (document_id) references app_public.document(id) on delete cascade,
  constraint content_ref_source_check check (num_nonnulls(variant_id, source_item_id) = 1),
  constraint content_ref_target_check check (
    (kind = 'asset' and asset_id is not null and num_nulls(document_id, item_id) = 2) or
    (kind in ('symbol', 'link') and document_id is not null and num_nulls(asset_id, item_id) = 2) or
    (kind = 'item' and item_id is not null and num_nulls(asset_id, document_id) = 2)
  ),
  constraint content_ref_scope_check check (in_draft or in_published)
);

-- All lead with a uuid: uuid_eq is leakproof, so they stay usable under RLS.
-- The flags are in no index, which keeps publish flips HOT.
create index content_ref_asset_idx
  on app_public.content_ref (asset_id) where asset_id is not null;
create index content_ref_document_idx
  on app_public.content_ref (document_id) where document_id is not null;
create index content_ref_item_idx
  on app_public.content_ref (item_id) where item_id is not null;
create index content_ref_source_item_idx
  on app_public.content_ref (source_item_id) where source_item_id is not null;

comment on index app_public.content_ref_asset_idx is 'Serves `Asset.usages` and the published asset lookups. Usable as an index condition under row level security because uuid equality is leakproof.';
comment on index app_public.content_ref_document_idx is 'Serves `Document.usages` and the symbol cleanup lookup.';
comment on index app_public.content_ref_item_idx is 'Serves `CollectionItem.usages` and the publish reference warnings.';
comment on index app_public.content_ref_source_item_idx is 'Serves `CollectionItem.references` and the reference sync of item writes.';
comment on table app_public.content_ref is E'@interface mode:single type:kind\n@type asset name:AssetReference attributes:asset_id\n@type symbol name:SymbolReference attributes:document_id\n@type link name:DocumentLinkReference attributes:document_id\n@type item name:ItemReference attributes:item_id\n@behavior -insert -update -delete -query:resource:list -query:resource:connection\nOne thing a document variant or a collection item references, typed by what it points at. Maintained by the server from the content; read it through `DocumentVariant.references`, `CollectionItem.references` and the `usages` of assets, documents and items.';
comment on column app_public.content_ref.variant_id is 'The variant whose content holds the reference. Null when a collection item holds it.';
comment on column app_public.content_ref.source_item_id is 'The collection item whose data holds the reference. Null when a variant holds it.';
comment on column app_public.content_ref.kind is 'Reference type discriminator: `symbol`, `asset`, `link` or `item`.';
comment on column app_public.content_ref.asset_id is 'The referenced asset. Null for other kinds.';
comment on column app_public.content_ref.document_id is 'The referenced symbol or linked document. Null for other kinds.';
comment on column app_public.content_ref.item_id is 'The referenced collection item. Null for other kinds.';
comment on column app_public.content_ref.in_draft is E'@behavior +attribute:filterBy\nTrue while the draft holds the reference.';
comment on column app_public.content_ref.in_published is E'@behavior +attribute:filterBy\nTrue while the live content holds the reference. The only rows visible with `content_read_published` alone.';
comment on constraint content_ref_variant_id_fkey on app_public.content_ref is E'@foreignFieldName references';
comment on constraint content_ref_document_fkey on app_public.content_ref is E'@foreignFieldName usages';

alter table app_public.content_ref enable row level security;

create policy content_ref_select on app_public.content_ref
  for select using (
    (select app_public.has_permission('content_read'))
    or (in_published and (select app_public.has_permission('content_read_published')))
  );

grant select on table app_public.content_ref to ":DB_ROLE_USER";

--!include functions/variant-refs.sql

--!include functions/document-variant-status.sql

create trigger document_variant_status_auto_update
  before update on app_public.document_variant
  for each row
  execute function app_private.document_variant_status_trigger();

-- 2,000 pages of 40 nodes: 15 KB vectors, 4.4 MB GIN (whole-JSON jsonb_to_tsvector: 30 KB, 11 MB).
-- 500-node page: 8.6 ms (whole-JSON: 15 ms).
--!include functions/document-search-vector.sql

create trigger _100_document_variant_search_text
  before insert or update of current_content, current_metadata on app_public.document_variant
  for each row
  execute function app_private.tg__document_variant_search_text();


-- "Every document keeps at least one variant" is enforced only in
-- `app_public.delete_document_variant`, not a constraint trigger: non-deferred
-- would block the `document` CASCADE delete; deferred skips rolled-back test transactions.

--!include functions/graphql-subscription.sql


-- Narrowed to *settings* columns: Hocuspocus writes `data`/`content_hash` on
-- every keystroke and would blow up the per-variant cache tag otherwise.
-- Global channel: no `status` (publishChanged covers publish apply) and only
-- rows the published-only select policy exposes, so drafts never leak ids.
create trigger _900_graphql_variant_all_insert
  after insert on app_public.document_variant
  for each row when (new.status in ('published', 'changed'))
  execute function app_private.tg__graphql_subscription('create', 'document_variant:all');
create trigger _900_graphql_variant_all_update
  after update of start_at, end_at, display_name, order_index
  on app_public.document_variant
  for each row when (old.status in ('published', 'changed') or new.status in ('published', 'changed'))
  execute function app_private.tg__graphql_subscription('update', 'document_variant:all');
create trigger _900_graphql_variant_all_delete
  after delete on app_public.document_variant
  for each row when (old.status in ('published', 'changed'))
  execute function app_private.tg__graphql_subscription('delete', 'document_variant:all');
create trigger _900_graphql_variant_doc_insert
  after insert on app_public.document_variant
  for each row execute function app_private.tg__graphql_subscription('create', 'document_variant:doc:$1', 'document_id');
create trigger _900_graphql_variant_doc_update
  after update of start_at, end_at, display_name, order_index, status
  on app_public.document_variant
  for each row execute function app_private.tg__graphql_subscription('update', 'document_variant:doc:$1', 'document_id');
create trigger _900_graphql_variant_doc_delete
  after delete on app_public.document_variant
  for each row execute function app_private.tg__graphql_subscription('delete', 'document_variant:doc:$1', 'document_id');


create type app_public.create_from_template_result as (
  document_id uuid,
  type        text
);

--!include functions/document-create.sql

create domain app_public.variant_pins as uuid[]
  constraint variant_pins_max check (cardinality(value) <= 100);

comment on domain app_public.variant_pins is 'Up to 100 variant ids.';

create type app_public.document_variant_context as (
  at       timestamptz,
  variants app_public.variant_pins
);

comment on type app_public.document_variant_context is 'Which variant a read shows per document. `at` (now when null) selects among the variants whose window contains it; the highest `orderIndex` wins, ties by the latest `startAt`. `variants` pins variants that win for their own document regardless of their window. A document without a matching variant is left out.';
comment on column app_public.document_variant_context.at is 'The moment whose variants a read shows; now when null.';
comment on column app_public.document_variant_context.variants is 'Up to 100 variant ids that win for their own document.';

--!include functions/document-variant-pick.sql

--!include functions/document-variants.sql


create table app_public.document_publish_history (
  id           uuid primary key not null default uuidv7(),
  document_id  uuid not null references app_public.document(id) on delete cascade,
  variant_id   uuid references app_public.document_variant(id) on delete set null,
  publish_id   uuid,
  content      jsonb,
  metadata     jsonb,
  data         bytea,
  ref_kinds    app_public.reference_kind[] not null default '{}',
  ref_ids      uuid[] not null default '{}',
  action       app_public.publish_history_action not null,
  created_by   text references app_auth."user"(id) on delete set null,
  published_by text not null references app_auth."user"(id),
  created_at   timestamptz not null default now()
);

create index publish_history_document_idx on app_public.document_publish_history(document_id, created_at desc);
create index publish_history_variant_idx on app_public.document_publish_history(variant_id, created_at desc) where variant_id is not null;
create index publish_history_publish_idx on app_public.document_publish_history(publish_id) where publish_id is not null;

comment on table app_public.document_publish_history is 'History of publish operations for documents, with the published content and metadata snapshot per publish.';
comment on column app_public.document_publish_history.variant_id is E'@behavior +attribute:filterBy\nThe specific variant this history entry covers. Nullable for unpublish rows that don''t target a specific variant.';
comment on column app_public.document_publish_history.publish_id is 'The publish (if any) that produced this history row. Null for unpublish entries.';
comment on column app_public.document_publish_history.content is 'The static content (root tree + props) that was published in this entry.';
comment on column app_public.document_publish_history.metadata is 'Metadata snapshot (name, type, custom fields) at the moment of publish.';
comment on column app_public.document_publish_history.ref_kinds is E'@behavior -attribute:select -attribute:insert -attribute:update -attribute:filterBy -attribute:orderBy\nKinds of the references the published content held, parallel to `ref_ids`. Restored with the content.';
comment on column app_public.document_publish_history.ref_ids is E'@behavior -attribute:select -attribute:insert -attribute:update -attribute:filterBy -attribute:orderBy\nTargets of the references the published content held, parallel to `ref_kinds`.';
comment on column app_public.document_publish_history.created_by is 'The user who made the change this entry published or unpublished. Null once the user was deleted.';
comment on column app_public.document_publish_history.published_by is 'The user who submitted the publish that produced this entry.';
comment on column app_public.document_publish_history.data is 'Binary snapshot of the document at publish time, used to restore it to this state. Null for unpublish entries.';

alter table app_public.document_publish_history enable row level security;

create policy publish_history_select on app_public.document_publish_history
  for select using ((select app_public.has_permission('content_read')));

grant select on app_public.document_publish_history to ":DB_ROLE_USER";

--!include functions/document-history.sql
