create type app_public.publish_status as enum (
  'draft', 'pending', 'applying', 'applied', 'failed'
);

create type app_public.publish_op_status as enum (
  'pending', 'applied', 'failed', 'skipped'
);

create type app_public.publish_op_kind as enum (
  'add', 'move', 'rename_slug', 'update_metadata', 'delete', 'publish_content', 'unpublish'
);

create type app_public.publish_tree_kind as enum ('document', 'symbol', 'collection');


create table app_public.publish (
  id           uuid primary key not null default uuidv7(),
  status       app_public.publish_status not null default 'draft',
  comment      text,
  submitted_at timestamptz,
  applied_at   timestamptz,
  error_reason text,
  created_by   text references app_auth."user"(id) on delete set null,
  submitted_by text references app_auth."user"(id) on delete set null,
  submitted_via text,
  contributors text[] not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table app_public.publish is E'@behavior -insert -update -delete\nThe unit of editor intent that groups operations to apply atomically, like a git commit.';
comment on column app_public.publish.status is 'Lifecycle: draft → pending → applying → applied | failed.';
comment on column app_public.publish.comment is 'Optional human description ("Q3 release", "Fix typo on /about").';
comment on column app_public.publish.submitted_via is E'@behavior -attribute:select\nThe OAuth client the submitter acted through. Null for first-party sessions.';

-- One global draft publish at a time. Anyone with the publisher role can
-- submit it. `created_by` is informational only (first author who touched
-- the draft).
create unique index publish_only_one_draft
  on app_public.publish ((true))
  where status = 'draft';

create index publish_status_idx on app_public.publish (status);
create index publish_created_by_idx on app_public.publish (created_by, created_at desc);
create index publish_applied_at_idx on app_public.publish (applied_at) where applied_at is not null;


create table app_public.publish_operation (
  id                        uuid primary key not null default uuidv7(),
  publish_id                uuid not null references app_public.publish(id) on delete cascade,
  tree                      app_public.publish_tree_kind not null,
  operation                 app_public.publish_op_kind not null,
  target_id                 uuid not null,
  payload                   jsonb not null default '{}',
  expected_prior_state      jsonb,
  before_tree_state         jsonb,
  deleted_subtree_snapshot  jsonb,
  status                    app_public.publish_op_status not null default 'pending',
  applied_at                timestamptz,
  error_reason              text,
  -- How many submit cycles this op has failed across. Carry-on-failure
  -- increments and refuses to re-carry past MAX_CARRY_ATTEMPTS so a poison
  -- pill doesn't reappear in every draft forever.
  attempt_count             int not null default 0,
  created_by                text references app_auth."user"(id) on delete set null,
  created_via               text default app_public.current_client_id(),
  applied_by                text references app_auth."user"(id) on delete set null,
  applied_via               text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  document_ref              uuid generated always as (nullif(coalesce(
    payload ->> 'document_id',
    before_tree_state ->> 'document_id',
    expected_prior_state ->> 'document_id'), '')::uuid) stored,
  snapshot_document_ids     jsonb generated always as (
    jsonb_path_query_array(deleted_subtree_snapshot, '$[*].document.id')) stored
);

comment on table app_public.publish_operation is E'@interface mode:single type:operation\n@type add name:PublishOperationAdd\n@type move name:PublishOperationMove\n@type rename_slug name:PublishOperationRenameSlug\n@type update_metadata name:PublishOperationUpdateMetadata\n@type delete name:PublishOperationDelete\n@type publish_content name:PublishOperationPublishContent\n@type unpublish name:PublishOperationUnpublish\n@behavior -insert -update -delete\nOne operation within a publish.';
comment on column app_public.publish_operation.target_id is 'For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id. For `collection` ops: the `CollectionItem` id.';
comment on column app_public.publish_operation.document_ref is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nThe document a tree op concerns, from its payload or saved prior state. Null for content ops and when none was recorded.';
comment on column app_public.publish_operation.applied_by is E'@behavior -attribute:select\nThe user who submitted the publish that applied this operation. Null for operations not applied and once the user was deleted.';
comment on column app_public.publish_operation.created_via is E'@behavior -attribute:select\nThe OAuth client the author of this operation acted through. Null for first-party sessions.';
comment on column app_public.publish_operation.applied_via is E'@behavior -attribute:select\nThe OAuth client the submitter of the applying publish acted through. Null for first-party sessions and operations not applied.';
comment on column app_public.publish_operation.payload is E'@behavior -attribute:select\nOp-specific input. Hidden from GraphQL; consumers use typed per-variant fields (e.g. PublishOperationRenameSlug.newSlug).';
comment on column app_public.publish_operation.expected_prior_state is E'@behavior -attribute:select\nWorker-internal optimistic-concurrency snapshot; for `publish_content`, the content fingerprint recorded at submit.';
comment on column app_public.publish_operation.before_tree_state is E'@behavior -attribute:select\nPre-apply snapshot of the published_tree row that this op mutated. Captured by start_applying_publish to enable a future undo path.';
comment on column app_public.publish_operation.deleted_subtree_snapshot is E'@behavior -attribute:select\nFor delete ops: serialised snapshot of the deleted subtree + each wrapped document''s published_data/metadata/data. Captured by apply_op_delete before the row is removed. Surfaced to GraphQL via the `deletedNode` computed column (root entry) and the future undo path.';
comment on column app_public.publish_operation.snapshot_document_ids is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nThe ids of the documents whose content `deleted_subtree_snapshot` holds, so a permanent delete finds the snapshots to clean.';

create unique index publish_operation_dedup_idx
  on app_public.publish_operation (publish_id, tree, target_id, operation);
create index publish_operation_publish_idx
  on app_public.publish_operation (publish_id, status);
create index publish_operation_target_idx
  on app_public.publish_operation (tree, target_id, status);
-- Audit timeline: tree ops in draft order, content ops in apply order. Each index holds
-- only its own arm's ops (250k-item collection publish: draft-order page 22 ms -> 2 ms).
create index publish_operation_applied_idx
  on app_public.publish_operation (applied_at desc, id desc)
  where status = 'applied' and (operation in ('publish_content', 'unpublish') or tree = 'collection');
create index publish_operation_drafted_idx
  on app_public.publish_operation (created_at desc, id desc)
  where status <> 'failed' and operation not in ('publish_content', 'unpublish') and tree <> 'collection';
create index publish_operation_author_idx
  on app_public.publish_operation (created_by, created_at desc, id desc)
  where status <> 'failed' and operation not in ('publish_content', 'unpublish') and tree <> 'collection';
create index publish_operation_applier_idx
  on app_public.publish_operation (applied_by, applied_at desc, id desc)
  where status = 'applied' and (operation in ('publish_content', 'unpublish') or tree = 'collection');
create index publish_operation_via_idx
  on app_public.publish_operation (created_via) where created_via is not null;
create index publish_operation_applied_via_idx
  on app_public.publish_operation (applied_via) where applied_via is not null;
create index publish_submitted_via_idx
  on app_public.publish (submitted_via) where submitted_via is not null;
-- Enum comparisons are not leakproof, so under RLS a status narrows scans only through an
-- index predicate (pending counts on the target index: 70 ms).
create index publish_operation_pending_idx
  on app_public.publish_operation (publish_id, id)
  where status = 'pending';
create index publish_operation_target_text_idx
  on app_public.publish_operation ((target_id::text));
create index publish_operation_deleted_document_idx
  on app_public.publish_operation ((expected_prior_state->>'document_id'), publish_id desc, id desc)
  where operation = 'delete';
create index publish_operation_restore_source_idx
  on app_public.publish_operation (tree, target_id, publish_id desc, id desc)
  where operation in ('add', 'delete');
create index publish_operation_document_ref_idx
  on app_public.publish_operation (document_ref) where document_ref is not null;
create index publish_operation_snapshot_documents_idx
  on app_public.publish_operation using gin (snapshot_document_ids)
  where snapshot_document_ids is not null;


alter table app_public.publish enable row level security;
alter table app_public.publish_operation enable row level security;

-- Every app role holds publish_read (writers contribute ops to the shared draft);
-- publish:read bearer clients hydrate publish events. Submitting is gated on document_publish.
create policy publish_select on app_public.publish
  for select
  using ((select app_public.has_permission('publish_read')));

create policy publish_operation_select on app_public.publish_operation
  for select
  using ((select app_public.has_permission('publish_read')));

grant select on app_public.publish to ":DB_ROLE_USER";
grant select on app_public.publish_operation to ":DB_ROLE_USER";


create table app_private.collection_publish_moved_item (
  publish_id uuid not null references app_public.publish(id) on delete cascade,
  item_id    uuid not null,
  collection text not null,
  primary key (publish_id, item_id)
);

comment on table app_private.collection_publish_moved_item is 'Live tree items whose position a publish changed without applying an operation on them or an item above them, such as the children of a parent that went live again.';

--!include functions/publish.sql
--!include functions/publish-apply.sql
--!include functions/publish-triggers.sql

create type app_public.publish_affected_targets as (
  slug_paths         text[],
  subtree_slug_paths text[],
  variant_ids        uuid[],
  symbol_ids         uuid[],
  symbol_slug_paths  text[],
  collection_names   text[],
  collection_item_ids   uuid[],
  bulk_collection_names text[],
  documents_changed     boolean
);

comment on type app_public.publish_affected_targets is 'Cache targets of the applied operations of a publish. Each list is distinct and null when empty.';
comment on column app_public.publish_affected_targets.slug_paths is 'Page slug paths whose content or URL changed, including the old path of moved, renamed or deleted pages.';
comment on column app_public.publish_affected_targets.subtree_slug_paths is 'Old and new slug paths of pages whose URL changed or that got deleted; every page below them changed too.';
comment on column app_public.publish_affected_targets.variant_ids is 'Variants whose content was published or unpublished.';
comment on column app_public.publish_affected_targets.symbol_ids is 'Symbol documents touched by content or symbol-tree operations.';
comment on column app_public.publish_affected_targets.symbol_slug_paths is 'Live slug paths of the touched symbols, including the old path of moved, renamed or deleted ones and of every symbol below a moved or renamed folder.';
comment on column app_public.publish_affected_targets.collection_names is 'Collections whose items were published, unpublished or deleted.';
comment on column app_public.publish_affected_targets.collection_item_ids is 'Collection items whose live state or live tree position the publish changed, of collections with at most 1,000 such items.';
comment on column app_public.publish_affected_targets.bulk_collection_names is 'Collections with more changed items than that; any of their items may have changed.';
comment on column app_public.publish_affected_targets.documents_changed is E'@notNull\nWhether the publish changed the page tree or page content, so document listings may have changed.';

--!include functions/publish-operation-fields.sql

create trigger _900_graphql_insert
  after insert on app_public.publish
  for each row execute function app_private.tg__graphql_subscription('create', 'publish:all');
create trigger _900_graphql_update
  after update of status on app_public.publish
  for each row execute function app_private.tg__graphql_subscription('update', 'publish:all');

create constraint trigger _900_date_at_commit
  after update of status on app_public.publish
  deferrable initially deferred
  for each row when (new.status in ('applied', 'failed') and old.status is distinct from new.status)
  execute function app_private.tg__date_at_commit('applied_at');

create trigger _900_graphql_notify
  after insert or update of status, payload or delete on app_public.publish_operation
  for each row execute function app_private.tg__graphql_publish_operation();
