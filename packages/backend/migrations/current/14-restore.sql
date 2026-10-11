create type app_public.tree_kind as enum ('document', 'symbol', 'template', 'asset');

comment on type app_public.tree_kind is 'Every content tree, including the asset tree, which never publishes. `publish_tree_kind` holds the trees that publish, plus collections.';

create type app_public.orphaned_document as (
  document_id          uuid,
  deleted_at           timestamptz,
  baseline_variant_id  uuid,
  node_id              uuid,
  last_known_name      text,
  last_known_slug_path text,
  tree                 app_public.tree_kind,
  was_published        boolean,
  source_kind          text,
  source_op_id         uuid,
  deleted_by           text,
  parent_node_id       uuid,
  node_type            text
);

comment on column app_public.orphaned_document.document_id is 'The soft-deleted document. Null for folders and assets.';
comment on column app_public.orphaned_document.node_type is '`folder`, or the tree''s leaf kind (`document`, `symbol`, `template`, `asset`). Restoring a folder re-creates its whole deleted subtree.';
comment on column app_public.orphaned_document.last_known_slug_path is 'Null for page folders, which never carry a slug.';
