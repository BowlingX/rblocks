create table app_private.pending_content_restore (
  variant_id uuid primary key references app_public.document_variant(id) on delete cascade,
  -- Deferred: a document delete reaches this row and its history on separate cascade paths.
  history_id uuid not null references app_public.document_publish_history(id) deferrable initially deferred,
  created_at timestamptz not null default now()
);

comment on table app_private.pending_content_restore is 'The publish history snapshot each queued room reload still has to load; history pruning keeps these rows until the reload ran.';

create table app_private.purged_tree_node (
  tree      app_public.tree_kind not null,
  node_id   uuid not null,
  purged_at timestamptz not null default now(),
  purged_by text references app_auth."user"(id) on delete set null,
  primary key (tree, node_id)
);

comment on table app_private.purged_tree_node is 'Trash entries deleted permanently: the trash and restores skip these nodes. Template and asset rows are dropped by the audit pruner together with the deletion records they hide; page and symbol rows stay, since publish operations are never pruned.';

--!include functions/restore-sources.sql
--!include functions/restore.sql
--!include functions/orphaned-documents.sql
--!include functions/trash-purge.sql
