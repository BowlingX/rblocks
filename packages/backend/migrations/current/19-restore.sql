create table app_private.pending_content_restore (
  variant_id uuid primary key references app_public.document_variant(id) on delete cascade,
  history_id uuid not null,
  created_at timestamptz not null default now()
);

comment on table app_private.pending_content_restore is 'The publish history snapshot each queued room reload still has to load; history pruning keeps these rows until the reload ran.';

--!include functions/restore-sources.sql
--!include functions/restore.sql
--!include functions/orphaned-documents.sql
