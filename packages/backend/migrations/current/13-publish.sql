create type app_public.publish_status as enum (
  'draft', 'pending', 'applying', 'applied', 'failed', 'cancelled'
);

create type app_public.publish_op_status as enum (
  'pending', 'applied', 'failed', 'skipped'
);

create type app_public.publish_op_kind as enum (
  'add', 'move', 'rename_slug', 'update_metadata', 'delete', 'publish_content', 'unpublish'
);

create type app_public.publish_tree_kind as enum ('document', 'symbol', 'template');


create table app_public.publish (
  id           uuid primary key not null default uuidv7(),
  status       app_public.publish_status not null default 'draft',
  comment      text,
  submitted_at timestamptz,
  applied_at   timestamptz,
  error_reason text,
  created_by   text references app_auth."user"(id) on delete set null,
  submitted_by text references app_auth."user"(id) on delete set null,
  contributors text[] not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table app_public.publish is E'@behavior -insert -update -delete\nThe unit of editor intent that groups operations to apply atomically, like a git commit.';
comment on column app_public.publish.status is 'Lifecycle: draft → pending → applying → applied | failed.';
comment on column app_public.publish.comment is 'Optional human description ("Q3 release", "Fix typo on /about").';

-- One global draft publish at a time. Anyone with the publisher role can
-- submit it. `created_by` is informational only (first author who touched
-- the draft).
create unique index publish_only_one_draft
  on app_public.publish ((true))
  where status = 'draft';

create index publish_status_idx on app_public.publish (status);
create index publish_created_by_idx on app_public.publish (created_by, created_at desc);


create table app_public.publish_operation (
  id                        uuid primary key not null default uuidv7(),
  publish_id                uuid not null references app_public.publish(id) on delete cascade,
  tree                      app_public.publish_tree_kind not null,
  operation                 app_public.publish_op_kind not null,
  target_id                 uuid not null,
  payload                   jsonb not null default '{}',
  expected_prior_state      jsonb,
  -- Pre-apply snapshot of the live published_* state, captured by
  -- start_applying_publish. Used by the worker to build the audit content
  -- diff in a retry-safe way (the in-memory capture would drift if the worker
  -- restarted mid-apply).
  before_published_content  jsonb,
  before_published_metadata jsonb,
  -- Pre-apply snapshot of the published_tree row for move/rename_slug/
  -- update_metadata ops. Lets a future undo path restore the actual prior
  -- parent/order/slug/name/type (the queue-time expected_prior_state is an
  -- optimistic-check artefact, not a reliable pre-apply view).
  before_tree_state         jsonb,
  -- For `delete` ops: serialised snapshot of the entire removed subtree.
  -- Lets a future undo path re-create the row + descendants + each
  -- wrapped document's published_data/metadata/data.
  deleted_subtree_snapshot  jsonb,
  status                    app_public.publish_op_status not null default 'pending',
  applied_at                timestamptz,
  error_reason              text,
  -- How many submit cycles this op has failed across. Carry-on-failure
  -- increments and refuses to re-carry past MAX_CARRY_ATTEMPTS so a poison
  -- pill doesn't reappear in every draft forever.
  attempt_count             int not null default 0,
  created_by                text references app_auth."user"(id) on delete set null,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

comment on table app_public.publish_operation is E'@interface mode:single type:operation\n@type add name:PublishOperationAdd\n@type move name:PublishOperationMove\n@type rename_slug name:PublishOperationRenameSlug\n@type update_metadata name:PublishOperationUpdateMetadata\n@type delete name:PublishOperationDelete\n@type publish_content name:PublishOperationPublishContent\n@type unpublish name:PublishOperationUnpublish\n@behavior -insert -update -delete\nOne operation within a publish.';
comment on column app_public.publish_operation.target_id is 'For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id.';
comment on column app_public.publish_operation.payload is E'@behavior -attribute:select\nOp-specific input. Hidden from GraphQL; consumers use typed per-variant fields (e.g. PublishOperationRenameSlug.newSlug).';
comment on column app_public.publish_operation.expected_prior_state is E'@behavior -attribute:select\nWorker-internal optimistic-concurrency snapshot.';
comment on column app_public.publish_operation.before_published_content is E'@behavior -attribute:select\nPre-apply audit snapshot, internal.';
comment on column app_public.publish_operation.before_published_metadata is E'@behavior -attribute:select\nPre-apply audit snapshot, internal.';
comment on column app_public.publish_operation.before_tree_state is E'@behavior -attribute:select\nPre-apply snapshot of the published_tree row that this op mutated. Captured by start_applying_publish to enable a future undo path.';
comment on column app_public.publish_operation.deleted_subtree_snapshot is E'@behavior -attribute:select\nFor delete ops: serialised snapshot of the deleted subtree + each wrapped document''s published_data/metadata/data. Captured by apply_op_delete before the row is removed. Surfaced to GraphQL via the `deletedNode` computed column (root entry) and the future undo path.';

create unique index publish_operation_dedup_idx
  on app_public.publish_operation (publish_id, tree, target_id, operation);
create index publish_operation_publish_idx
  on app_public.publish_operation (publish_id, status);
create index publish_operation_target_idx
  on app_public.publish_operation (tree, target_id, status);


alter table app_public.publish enable row level security;
alter table app_public.publish_operation enable row level security;

-- Publishes (drafts + applied + their ops) are visible to anyone holding the
-- `publish_read` permission: every authenticated app role — content writers
-- contribute ops to the shared draft and need to see it — plus OAuth bearer
-- clients granted the `publish:read` scope (hydrating publish events for cache
-- invalidation). Submitting stays gated on `document_publish`.
create policy publish_select on app_public.publish
  for select
  using ((select app_public.has_permission('publish_read')));

create policy publish_operation_select on app_public.publish_operation
  for select
  using ((select app_public.has_permission('publish_read')));

grant select on app_public.publish to ":DB_ROLE_USER";
grant select on app_public.publish_operation to ":DB_ROLE_USER";


--!include functions/publish.sql
--!include functions/publish-apply.sql
--!include functions/publish-triggers.sql

-- Two fields (not a union): PostGraphile auto-types the polymorphism
-- downstream (DocumentTree → DocumentFolder|PageNode, SymbolTree →
-- SymbolFolder|Symbol), so a union would gain nothing.
create or replace function app_public.publish_operation_document_source(
  op app_public.publish_operation
) returns app_public.document_tree
language sql stable as $$
  select t.* from app_public.document_tree t
  where op.tree = 'document'
    and (
      (op.operation in ('publish_content', 'unpublish') and t.document_id = (
        select v.document_id from app_public.document_variant v
        where v.id = op.target_id
      ))
      or (op.operation not in ('publish_content', 'unpublish') and t.id = op.target_id)
    )
  limit 1
$$;

create or replace function app_public.publish_operation_symbol_source(
  op app_public.publish_operation
) returns app_public.symbol_tree
language sql stable as $$
  select t.* from app_public.symbol_tree t
  where op.tree = 'symbol'
    and (
      (op.operation in ('publish_content', 'unpublish') and t.document_id = (
        select v.document_id from app_public.document_variant v
        where v.id = op.target_id
      ))
      or (op.operation not in ('publish_content', 'unpublish') and t.id = op.target_id)
    )
  limit 1
$$;

create or replace function app_public.publish_operation_variant(
  op app_public.publish_operation
) returns app_public.document_variant
language sql stable as $$
  select v.* from app_public.document_variant v
  where op.operation in ('publish_content', 'unpublish') and v.id = op.target_id
  limit 1
$$;

grant execute on function app_public.publish_operation_document_source(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_symbol_source(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_variant(app_public.publish_operation) to ":DB_ROLE_USER";


create or replace function app_public.publish_operation_affected_slug_paths(
  op app_public.publish_operation
) returns text[]
language sql stable security definer as $$
  select array_agg(dt.slug_path)
  from app_public.document_tree dt
  where op.tree = 'document'
    and op.operation in ('publish_content', 'unpublish')
    and dt.slug_path is not null
    and dt.document_id = (
      select v.document_id from app_public.document_variant v where v.id = op.target_id
    )
$$;

comment on function app_public.publish_operation_affected_slug_paths(app_public.publish_operation) is 'Page slug paths this operation touches. Null for non-page operations.';

create or replace function app_public.publish_operation_affected_symbol_id(
  op app_public.publish_operation
) returns uuid
language sql stable security definer as $$
  select v.document_id
  from app_public.document_variant v
  where op.tree = 'symbol'
    and op.operation in ('publish_content', 'unpublish')
    and v.id = op.target_id
$$;

comment on function app_public.publish_operation_affected_symbol_id(app_public.publish_operation) is 'Symbol document id this operation touches. Null for non-symbol operations.';

grant execute on function app_public.publish_operation_affected_slug_paths(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_affected_symbol_id(app_public.publish_operation) to ":DB_ROLE_USER";


create or replace function app_public.publish_operation_previous_slug_path(
  op app_public.publish_operation
) returns text
language plpgsql stable security definer as $$
declare
  v_parent_id uuid;
  v_slug      text;
  v_prefix    text;
  v_state     jsonb;
begin
  if op.operation = 'delete' then
    if op.deleted_subtree_snapshot is not null then
      return op.deleted_subtree_snapshot->0->'tree_row'->>'slug_path';
    end if;
    -- Snapshot is null when the page was never published; expected_prior_state
    -- still has slug + parent_id from the trigger.
    v_state := op.expected_prior_state;
    if v_state is null then return null; end if;
    if v_state->>'node_type' <> 'document' then return null; end if;
    v_slug := v_state->>'slug';
    if v_slug is null then return null; end if;
    v_parent_id := nullif(v_state->>'parent_id', '')::uuid;
    v_prefix := app_private.compose_published_slug_prefix(v_parent_id);
    if v_prefix = '' then return v_slug; end if;
    return v_prefix || '/' || v_slug;
  end if;

  if op.operation in ('move', 'rename_slug', 'update_metadata') then
    if op.before_tree_state is null then return null; end if;
    v_slug := op.before_tree_state->>'slug';
    if v_slug is null then return null; end if;
    v_parent_id := nullif(op.before_tree_state->>'parent_id', '')::uuid;
    v_prefix := app_private.compose_published_slug_prefix(v_parent_id);
    if v_prefix = '' then return v_slug; end if;
    return v_prefix || '/' || v_slug;
  end if;

  return null;
end;
$$;

comment on function app_public.publish_operation_previous_slug_path(app_public.publish_operation) is 'Slug path the row had before this operation. Null for operations that don''t change a URL (add, publish_content, unpublish, symbol-tree ops).';

create or replace function app_public.publish_operation_deleted_node(
  op app_public.publish_operation
) returns app_public.published_tree
language plpgsql stable security definer as $$
declare
  v_tree_row jsonb;
  v_state    jsonb;
  v_parent   uuid;
  v_slug     text;
begin
  if op.operation <> 'delete' then return null; end if;

  if op.deleted_subtree_snapshot is not null then
    v_tree_row := op.deleted_subtree_snapshot->0->'tree_row';
    if v_tree_row is not null then
      return jsonb_populate_record(null::app_public.published_tree, v_tree_row);
    end if;
  end if;

  -- Fall back to expected_prior_state for never-published deletes.
  v_state := op.expected_prior_state;
  if v_state is null then return null; end if;

  v_parent := nullif(v_state->>'parent_id', '')::uuid;
  v_slug   := v_state->>'slug';

  return jsonb_populate_record(null::app_public.published_tree, jsonb_build_object(
    'id',          op.target_id,
    'parent_id',   v_parent,
    'document_id', nullif(v_state->>'document_id', '')::uuid,
    'path',        replace(op.target_id::text, '-', '_'),
    'slug',        v_slug,
    'slug_path',   case
      when v_state->>'node_type' <> 'document' or v_slug is null then null
      when app_private.compose_published_slug_prefix(v_parent) = '' then v_slug
      else app_private.compose_published_slug_prefix(v_parent) || '/' || v_slug
    end,
    'name',        coalesce(v_state->>'name', ''),
    'type',        null,
    'node_type',   case
      when v_state->>'node_type' = 'folder' then 'folder'
      else 'document'
    end
  ));
end;
$$;

comment on function app_public.publish_operation_deleted_node(app_public.publish_operation) is 'Root of the deleted subtree, carrying its displayed name, slug, and slug path.';

grant execute on function app_public.publish_operation_previous_slug_path(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_deleted_node(app_public.publish_operation) to ":DB_ROLE_USER";

drop trigger if exists _900_graphql_insert on app_public.publish;
drop trigger if exists _900_graphql_update on app_public.publish;
create trigger _900_graphql_insert
  after insert on app_public.publish
  for each row execute function app_private.tg__graphql_subscription('create', 'publish:all');
create trigger _900_graphql_update
  after update of status on app_public.publish
  for each row execute function app_private.tg__graphql_subscription('update', 'publish:all');

drop trigger if exists _900_graphql_insert on app_public.publish_operation;
drop trigger if exists _900_graphql_update on app_public.publish_operation;
drop trigger if exists _900_graphql_delete on app_public.publish_operation;
create trigger _900_graphql_insert
  after insert on app_public.publish_operation
  for each row execute function app_private.tg__graphql_subscription('create', 'publish_operation:all');
create trigger _900_graphql_update
  after update of status, payload on app_public.publish_operation
  for each row execute function app_private.tg__graphql_subscription('update', 'publish_operation:all');
create trigger _900_graphql_delete
  after delete on app_public.publish_operation
  for each row execute function app_private.tg__graphql_subscription('delete', 'publish_operation:all');
