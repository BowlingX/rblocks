drop table if exists app_public.document cascade;

create type app_public.document_status as enum (
  'draft', 'published', 'changed'
);

create table app_public.document (
  id         uuid primary key not null default uuidv7(),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table app_public.document is 'A page or symbol''s identity row. All content lives in `document_variant` rows (every document has at least one). Tree rows (document_tree / symbol_tree) reference this row.';
comment on column app_public.document.deleted_at is 'Set when the document is orphaned (no longer referenced by any tree node). The content is retained and restorable.';
create index document_deleted_at_idx on app_public.document (deleted_at) where deleted_at is not null;

alter table app_public.document enable row level security;

create policy document_select on app_public.document
  for select using (app_private.can_read_content());

create policy document_insert on app_public.document
  for insert with check (app_public.has_permission('content_write'));

create policy document_update on app_public.document
  for update using (app_public.has_permission('content_write'));

create policy document_delete on app_public.document
  for delete using (app_public.has_permission('content_write'));

grant select, insert(id, created_at), update(updated_at), delete on table app_public.document to ":DB_ROLE_USER";

create type app_public.publish_history_action as enum (
  'publish', 'unpublish'
);


drop table if exists app_public.document_variant cascade;

create table app_public.document_variant (
  id                    uuid primary key not null default uuidv7(),
  document_id           uuid not null references app_public.document(id) on delete cascade,
  display_name          text not null,
  start_at              timestamptz,
  end_at                timestamptz,
  order_index           text not null default 'a0',
  data                  bytea not null,
  current_content       jsonb,
  current_metadata      jsonb,
  current_symbol_refs   uuid[] not null default '{}',
  content_hash          text,
  published_data        jsonb,
  published_metadata    jsonb,
  published_symbol_refs uuid[] not null default '{}',
  published_at          timestamptz,
  published_by          text references app_auth."user"(id) on delete set null,
  status                app_public.document_status not null default 'draft',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- Hot-path index for resolve_active_variant.
create index document_variant_resolver_idx
  on app_public.document_variant (document_id, order_index desc, start_at desc, id)
  where status in ('published', 'changed');

comment on table app_public.document_variant is E'@behavior -insert -update -delete\nA scheduled (time-windowed) variant of a document. Every document has at least one variant; the "baseline" is the one with the lowest order_index.';
comment on column app_public.document_variant.order_index is 'Fractional index string for sibling ordering. Higher key = higher priority at resolution time. The lowest-order_index row is the baseline variant.';
-- Expose document_id as a filterable + orderable column so the editor can
-- `documentVariants(condition: { documentId: $id })` without going through a
-- Document → documentVariants relation. PostGraphile V5 attribute behaviors
-- require the `attribute:` scope; `+attribute:filterBy` adds the column to
-- the Condition input type.
comment on column app_public.document_variant.document_id is E'@behavior +attribute:filterBy +attribute:orderBy';
comment on column app_public.document_variant.content_hash is E'@behavior -attribute:select\nsha256 of canonical `JSON` of (`current_content` + `current_metadata`). Used for the publishing pipeline.';
comment on column app_public.document_variant.published_symbol_refs is 'Symbols this variant''s published content references.';

comment on column app_public.document_variant.data is E'@behavior -attribute:select\nGC-compacted Yjs binary of the live editing state. Read by Hocuspocus via direct SQL and by the gated resolvedDocument resolver — never selected as a GraphQL field.';
comment on column app_public.document_variant.current_content is E'@behavior -attribute:select\nDraft static content. Served only through the permission-gated resolvedDocument resolver, never as a raw field.';
comment on column app_public.document_variant.current_metadata is E'@behavior -attribute:select\nDraft metadata snapshot. Served only through the gated resolvedDocument resolver.';
comment on column app_public.document_variant.current_symbol_refs is E'@behavior -attribute:select\nSymbols the draft content references. Internal to the publish pipeline; not exposed as a field.';

alter table app_public.document_variant enable row level security;

create policy document_variant_select_published on app_public.document_variant
  for select using (
    app_public.has_permission('content_read')
    or (status in ('published', 'changed') and app_public.has_permission('content_read_published'))
  );
create policy document_variant_insert on app_public.document_variant
  for insert with check (app_public.has_permission('content_write'));
create policy document_variant_update on app_public.document_variant
  for update using (app_public.has_permission('content_write'));
create policy document_variant_delete on app_public.document_variant
  for delete using (app_public.has_permission('content_write'));

grant select,
      insert (id, document_id, display_name, start_at, end_at,
              order_index, data, current_content, current_metadata,
              current_symbol_refs, content_hash, created_at),
      update (display_name, start_at, end_at, order_index,
              data, current_content, current_metadata, current_symbol_refs,
              content_hash, updated_at, status,
              published_data, published_metadata, published_symbol_refs,
              published_at, published_by),
      delete
      on table app_public.document_variant to ":DB_ROLE_USER";


create or replace function app_private.document_variant_status_trigger() returns trigger as $$
begin
  if NEW.content_hash is distinct from OLD.content_hash and OLD.status = 'published' then
    NEW.status := 'changed';
  end if;
  return NEW;
end;
$$ language plpgsql;

drop trigger if exists document_variant_status_auto_update on app_public.document_variant;
create trigger document_variant_status_auto_update
  before update on app_public.document_variant
  for each row
  execute function app_private.document_variant_status_trigger();


-- "Every document keeps at least one variant" — the
-- `app_public.delete_document_variant` function enforces this directly.
-- We deliberately do NOT install a constraint trigger here:
--   - A non-deferred trigger would block the `document → variant` CASCADE
--     delete (children are deleted before the parent in PG; the trigger
--     would see "0 variants left, parent still there" and raise).
--   - A deferred trigger fires at commit time, which doesn't fire inside
--     test transactions that roll back.
-- The function-level check covers the common path (editor UI calls); direct
-- SQL deletes from migrations/admin bypass it — acceptable, since direct
-- SQL is already an admin-only escape hatch.


-- Ensure the shared trigger function exists before we attach our triggers.
-- Idempotent (create or replace) so 05-document-tree.sql can also include it
-- without conflict.
--!include functions/graphql-subscription.sql

-- pg_notify-backed subscription triggers. Mirror document_tree's pattern
-- (see graphql-subscription.sql + 05-document-tree.sql) so the editor and
-- the Next.js cache layer can both react to variant lifecycle events
-- without polling.
drop trigger if exists _900_graphql_variant_all_insert on app_public.document_variant;
drop trigger if exists _900_graphql_variant_all_update on app_public.document_variant;
drop trigger if exists _900_graphql_variant_all_delete on app_public.document_variant;
drop trigger if exists _900_graphql_variant_doc_insert on app_public.document_variant;
drop trigger if exists _900_graphql_variant_doc_update on app_public.document_variant;
drop trigger if exists _900_graphql_variant_doc_delete on app_public.document_variant;

-- UPDATE triggers narrowed to *settings* columns that actually affect
-- `resolve_active_variant` (or the editor's variants-list UI). Hocuspocus
-- persistence writes `data` / `content_hash` / `current_*` on every keystroke
-- — those don't change what the public sees (pages render `published_data`)
-- and emitting on them blew up the per-variant cache tag once per editor
-- save. `published_data` / `status` flips happen through `apply_publish_content`
-- + `apply_unpublish`, which `onPublish` already invalidates via
-- `affectedVariantIds`; narrowing here avoids the double-fan-out without
-- losing the settings-bypass case.
create trigger _900_graphql_variant_all_insert
  after insert on app_public.document_variant
  for each row execute function app_private.tg__graphql_subscription('create', 'document_variant:all');
create trigger _900_graphql_variant_all_update
  after update of start_at, end_at, display_name, order_index, status
  on app_public.document_variant
  for each row execute function app_private.tg__graphql_subscription('update', 'document_variant:all');
create trigger _900_graphql_variant_all_delete
  after delete on app_public.document_variant
  for each row execute function app_private.tg__graphql_subscription('delete', 'document_variant:all');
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


create or replace function app_public.create_document_with_content(
  p_row_id uuid,
  p_data bytea
) returns app_public.document_variant as $$
declare
  v_doc app_public.document;
  v_variant app_public.document_variant;
begin
  perform app_private.assert_content_write();

  insert into app_public.document (id) values (p_row_id)
  on conflict (id) do nothing
  returning * into v_doc;

  if v_doc.id is null then
    select * into v_doc from app_public.document where id = p_row_id;
  end if;

  -- Seed the document with its initial variant. order_index 'a0' marks it
  -- as the baseline; subsequent variants (added later via the variants
  -- form) get fresh UUIDs and higher fractional indices.
  --
  -- The baseline variant shares its `id` with the parent document. This
  -- single-id-per-document convention lets the Hocuspocus room (keyed by
  -- the persisted document's UUID for both pages and symbols) match the
  -- variant the persistence layer reads/writes. Multi-variant documents
  -- still allocate fresh UUIDs for the additional variants.
  insert into app_public.document_variant
    (id, document_id, display_name, data, order_index)
  values (v_doc.id, v_doc.id, 'Default', p_data, 'a0')
  on conflict (id) do nothing
  returning * into v_variant;

  if v_variant.id is null then
    select * into v_variant from app_public.document_variant where id = v_doc.id;
  end if;

  return v_variant;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.create_document_with_content(uuid, bytea) is 'Creates a document and its baseline variant in one call.';

grant execute on function app_public.create_document_with_content(uuid, bytea) to ":DB_ROLE_USER";


-- Returns the deterministic "baseline" variant for a document — the row with
-- the lowest order_index. Replaces the legacy default_variant_id() lookup that
-- keyed on variant_key='default'. Stable result for any document with at
-- least one variant (which is all of them per the min-1 trigger above).
create or replace function app_private.baseline_variant_id(p_document_id uuid)
returns uuid
language sql stable as $$
  select id from app_public.document_variant
  where document_id = p_document_id
  order by order_index, id
  limit 1;
$$;

grant execute on function app_private.baseline_variant_id(uuid) to ":DB_ROLE_USER";


create type app_public.create_from_template_result as (
  document_id uuid,
  type        text
);

create or replace function app_public.create_document_from_template(
  p_row_id uuid,
  p_template_id uuid
) returns app_public.create_from_template_result as $$
declare
  v_data bytea;
  v_type text;
  v_result app_public.create_from_template_result;
begin
  perform app_private.assert_content_write();

  select dv.data, dv.current_metadata->>'type'
    into v_data, v_type
  from app_public.document_variant dv
  where dv.id = app_private.baseline_variant_id(p_template_id);

  if v_data is null then
    raise exception 'Template % not found', p_template_id using errcode = 'no_data_found';
  end if;

  perform app_public.create_document_with_content(p_row_id, v_data);

  v_result.document_id := p_row_id;
  v_result.type := v_type;
  return v_result;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.create_document_from_template(uuid, uuid) is 'Creates a document by copying the baseline content of an existing template, returning the new document id and the template''s page type.';

grant execute on function app_public.create_document_from_template(uuid, uuid) to ":DB_ROLE_USER";

--!include functions/document-variants.sql


drop table if exists app_public.document_publish_history cascade;

create table app_public.document_publish_history (
  id           uuid primary key not null default uuidv7(),
  document_id  uuid not null references app_public.document(id) on delete cascade,
  variant_id   uuid references app_public.document_variant(id) on delete set null,
  publish_id   uuid,
  content      jsonb,
  metadata     jsonb,
  data         bytea,
  action       app_public.publish_history_action not null,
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
comment on column app_public.document_publish_history.data is 'Binary snapshot of the document at publish time, used to restore it to this state. Null for unpublish entries.';

alter table app_public.document_publish_history enable row level security;

create policy publish_history_select on app_public.document_publish_history
  for select using (app_public.has_permission('content_read'));

grant select on app_public.document_publish_history to ":DB_ROLE_USER";
