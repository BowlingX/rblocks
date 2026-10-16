create table app_private.pending_content_restore (
  variant_id uuid primary key references app_public.document_variant(id) on delete cascade,
  -- Deferred: a document delete reaches this row and its history on separate cascade paths.
  history_id uuid not null references app_public.document_publish_history(id) deferrable initially deferred,
  created_at timestamptz not null default now()
);

comment on table app_private.pending_content_restore is 'The publish history snapshot each queued room reload still has to load; history pruning keeps these rows until the reload ran.';

--!include functions/restore-sources.sql
--!include functions/restore.sql
--!include functions/orphaned-documents.sql
