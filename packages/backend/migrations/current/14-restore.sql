create type app_public.orphaned_document as (
  document_id          uuid,
  deleted_at           timestamptz,
  baseline_variant_id  uuid,
  node_id              uuid,
  last_known_name      text,
  last_known_slug_path text,
  tree                 app_public.publish_tree_kind,
  was_published        boolean,
  source_kind          text,
  source_op_id         uuid,
  deleted_by           text,
  parent_node_id       uuid
);

--!include functions/orphaned-documents.sql
--!include functions/restore.sql
