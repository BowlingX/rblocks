create or replace function app_public.orphaned_documents(
  p_trees app_public.tree_kind[] default null
) returns setof app_public.orphaned_document
language sql stable security definer set search_path = pg_catalog, public as $$
  with sources as (
    select * from app_private.deleted_node_sources(p_trees)
  )
  select * from (
    (
    select distinct on (s.tree, coalesce(d.id, a.id, s.target_id))
      d.id as document_id,
      coalesce(d.deleted_at, a.deleted_at, s.deleted_at) as deleted_at,
      app_private.baseline_variant_id(d.id) as baseline_variant_id,
      s.target_id as node_id,
      coalesce(nullif(s.src->>'name', ''), a.original_filename) as last_known_name,
      s.slug_path as last_known_slug_path,
      s.tree,
      s.was_published,
      s.operation as source_kind,
      s.op_id as source_op_id,
      s.created_by as deleted_by,
      nullif(s.src->>'parent_id', '')::uuid as parent_node_id,
      coalesce(s.src->>'node_type', s.tree::text) as node_type
    from sources s
    left join app_public.document d
      on s.tree <> 'asset' and d.id = nullif(s.src->>'document_id', '')::uuid
    left join app_public.asset a
      on s.tree = 'asset' and a.id = nullif(s.src->>'asset_id', '')::uuid
    where (
        s.src->>'node_type' = 'folder'
        or d.deleted_at is not null
        or (a.deleted_at is not null and a.state = 'ready')
      )
      and (
        (s.tree = 'asset' and (select app_public.has_permission('asset_read')))
        or (s.tree <> 'asset' and (select app_public.has_permission('content_read')))
      )
    order by s.tree, coalesce(d.id, a.id, s.target_id), s.deleted_at desc, s.op_id desc
    )

    union all

    -- Soft-deleted with no recorded op (deleted outside a user session):
    -- listed for visibility, but there is no node to restore.
    select d.id, d.deleted_at, app_private.baseline_variant_id(d.id),
      null, null, null, null, false, null, null, null, null, 'document'
    from app_private.nodeless_trash_documents() d
    where (p_trees is null or 'document' = any(p_trees))
      and (select app_public.has_permission('content_read'))
  ) orphans
  -- document_id breaks ties so cursor pages stay stable for rows without a node.
  order by deleted_at desc nulls last, last_known_slug_path nulls last, node_id, document_id;
$$;

comment on function app_public.orphaned_documents(app_public.tree_kind[]) is 'Deleted tree items with their last-known identity: soft-deleted documents and assets plus deleted folders of every tree, restored ones excluded. `nodeId` is the original tree-node id and the handle taken by the restore and purge mutations. Page and symbol rows come from publish operations; template and asset rows from the deletion audit log. `trees` limits the result to the given trees.';

grant execute on function app_public.orphaned_documents(app_public.tree_kind[]) to ":DB_ROLE_USER";


create or replace function app_public.orphaned_document_is_live(o app_public.orphaned_document) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select app_public.has_permission('content_read')
    and app_private.trash_entry_live(coalesce(o.tree, 'document'), o.node_id, o.document_id)
$$;

comment on function app_public.orphaned_document_is_live(app_public.orphaned_document) is 'True while the entry is still live because its deletion is not published yet. Such an entry cannot be deleted permanently. Always false for assets.';

grant execute on function app_public.orphaned_document_is_live(app_public.orphaned_document) to ":DB_ROLE_USER";

-- Picks the trash entry's source row like restore_sources, by document instead of node.
create or replace function app_public.document_deleted_name(d app_public.document)
returns text stable security definer set search_path = pg_catalog, public
begin atomic
  select coalesce(
    (
      select coalesce(po.expected_prior_state, po.payload)->>'name'
      from app_public.publish_operation po
      where po.document_ref = d.id
        and po.operation in ('delete', 'add')
        and coalesce(po.expected_prior_state, po.payload) ? 'slug'
      order by po.publish_id desc,
        (po.operation = 'delete' and po.status <> 'skipped') desc,
        (po.operation = 'add') desc,
        po.id desc
      limit 1
    ),
    (
      select a.name from app_private.tree_deletion_audit a
      where a.tree = 'template' and a.ref_id = d.id
      order by a.created_at desc, a.audit_id desc
      limit 1
    )
  )
  where d.deleted_at is not null and (select app_public.has_permission('content_read'));
end;

comment on function app_public.document_deleted_name(app_public.document) is 'The name the document had in its tree when it moved to the trash. Null while a tree node holds it, and for callers without `content_read`.';

grant execute on function app_public.document_deleted_name(app_public.document) to ":DB_ROLE_USER";
