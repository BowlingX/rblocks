create or replace view app_private.tree_deletion_audit as
  select 'template'::app_public.tree_kind as tree, l.entity_id, l.id as audit_id, l.user_id, l.created_at,
         d.parent_id, d.slug, d.slug_path, d.name, d.node_type, d.order_index, d.document_id as ref_id
  from app_public.audit_log l
  join app_public.audit_template_detail d on d.audit_id = l.id
  where l.entity_type = 'template' and l.action = 'TEMPLATE_DELETED'
  union all
  select 'asset', l.entity_id, l.id, l.user_id, l.created_at,
         d.parent_id, d.slug, d.slug_path, d.name, d.node_type, d.order_index, d.asset_id
  from app_public.audit_log l
  join app_public.audit_asset_detail d on d.audit_id = l.id
  where l.entity_type = 'asset' and l.action = 'ASSET_DELETED';


-- Deletion rows the trash can still restore from survive the retention window:
-- the node is absent from its tree, was not purged, and a leaf still has its asset or document.
create or replace function app_private.prune_audit_log(p_days int) returns int
language sql volatile as $$
  with pruned as (
    delete from app_public.audit_log l
    where l.created_at < now() - make_interval(days => p_days)
      and l.id not in (
        select a.audit_id from app_private.tree_deletion_audit a
        where not exists (select 1 from app_public.template_tree t where a.tree = 'template' and t.id = a.entity_id)
          and not exists (select 1 from app_public.asset_tree t where a.tree = 'asset' and t.id = a.entity_id)
          and not exists (select 1 from app_private.purged_tree_node p where p.tree = a.tree and p.node_id = a.entity_id)
          and (
            a.node_type = 'folder'
            or exists (select 1 from app_public.asset x where a.tree = 'asset' and x.id = a.ref_id)
            or exists (select 1 from app_public.document x where a.tree = 'template' and x.id = a.ref_id)
          )
      )
    returning 1
  ), forgotten as (
    -- A purged node's deletion rows are older than its purge, so they are gone by now.
    delete from app_private.purged_tree_node
    where tree in ('template', 'asset')
      and purged_at < now() - make_interval(days => p_days)
  )
  select count(*)::int from pruned
$$;

comment on function app_private.prune_audit_log(int) is 'Worker-only: deletes audit rows older than the given number of days, keeping the deletion rows the trash still restores from, and forgets purged trash entries of the same age. Returns the number of audit rows removed.';

create or replace function app_private.restore_sources(
  p_tree app_public.tree_kind
) returns table (
  target_id  uuid,
  src        jsonb,
  operation  text,
  op_id      uuid,
  created_by text,
  deleted_at timestamptz
) language plpgsql stable security definer set search_path = pg_catalog, public as $$
begin
  if p_tree in ('template', 'asset') then
    return query
      select distinct on (a.entity_id)
        a.entity_id,
        jsonb_build_object(
          'parent_id',   a.parent_id,
          'slug',        a.slug,
          'slug_path',   a.slug_path,
          'name',        a.name,
          'node_type',   a.node_type,
          case when p_tree = 'asset' then 'asset_id' else 'document_id' end, a.ref_id,
          'order_index', a.order_index
        ),
        'delete'::text, a.audit_id, a.user_id, a.created_at
      from app_private.tree_deletion_audit a
      where a.tree = p_tree
        and not exists (
          select 1 from app_private.purged_tree_node p
          where p.tree = p_tree and p.node_id = a.entity_id
        )
      order by a.entity_id, a.created_at desc, a.audit_id desc;
    return;
  end if;

  return query
    select distinct on (po.target_id)
      po.target_id,
      coalesce(po.expected_prior_state, po.payload),
      po.operation::text,
      po.id,
      po.created_by,
      case when po.operation = 'delete' then po.created_at else po.updated_at end
    from app_public.publish_operation po
    where po.tree = p_tree::text::app_public.publish_tree_kind
      and po.operation in ('delete', 'add')
      and coalesce(po.expected_prior_state, po.payload) ? 'slug'
      and not exists (
        select 1 from app_private.purged_tree_node p
        where p.tree = p_tree and p.node_id = po.target_id
      )
    -- Newest publish wins; within one publish a delete op is the truth unless
    -- a restore skipped it, then the add op carries the folded final state.
    order by po.target_id, po.publish_id desc,
      (po.operation = 'delete' and po.status <> 'skipped') desc,
      (po.operation = 'add') desc,
      po.id desc;
end;
$$;


-- The tree filter lives here so untouched branches are pruned before they scan.
create or replace function app_private.deleted_node_sources(
  p_trees app_public.tree_kind[]
) returns table (
  tree          app_public.tree_kind,
  target_id     uuid,
  src           jsonb,
  slug_path     text,
  operation     text,
  op_id         uuid,
  created_by    text,
  deleted_at    timestamptz,
  was_published boolean
) language sql stable security definer set search_path = pg_catalog, public as $$
  select 'document'::app_public.tree_kind, s.target_id, s.src,
         case when s.src->>'node_type' = 'document'
           then coalesce((app_public.publish_operation_deleted_node(po)).slug_path, s.src->>'slug_path', s.src->>'slug')
         end,
         s.operation, s.op_id, s.created_by, s.deleted_at,
         po.deleted_subtree_snapshot is not null
  from app_private.restore_sources('document') s
  join app_public.publish_operation po on po.id = s.op_id
  where (p_trees is null or 'document' = any(p_trees))
    and not exists (select 1 from app_public.document_tree t where t.id = s.target_id)

  union all

  select 'symbol', s.target_id, s.src, s.src->>'slug',
         s.operation, s.op_id, s.created_by, s.deleted_at, false
  from app_private.restore_sources('symbol') s
  where (p_trees is null or 'symbol' = any(p_trees))
    and not exists (select 1 from app_public.symbol_tree t where t.id = s.target_id)

  union all

  select 'template', s.target_id, s.src, s.src->>'slug_path',
         s.operation, s.op_id, s.created_by, s.deleted_at, false
  from app_private.restore_sources('template') s
  where (p_trees is null or 'template' = any(p_trees))
    and not exists (select 1 from app_public.template_tree t where t.id = s.target_id)

  union all

  select 'asset', s.target_id, s.src, s.src->>'slug_path',
         s.operation, s.op_id, s.created_by, s.deleted_at, false
  from app_private.restore_sources('asset') s
  where (p_trees is null or 'asset' = any(p_trees))
    and not exists (select 1 from app_public.asset_tree t where t.id = s.target_id)
$$;


create or replace function app_private.nodeless_trash_documents() returns setof app_public.document
language sql stable as $$
  select d.*
  from app_public.document d
  where d.deleted_at is not null
    and not exists (
      select 1
      from app_private.deleted_node_sources(array['document', 'symbol', 'template']::app_public.tree_kind[]) s
      where s.src->>'document_id' = d.id::text
    )
$$;

comment on function app_private.nodeless_trash_documents() is 'Soft-deleted documents no trash entry of any content tree names, deleted outside a user session. The page trash lists them without a node.';


create or replace function app_private.trash_entry_live(
  p_tree app_public.tree_kind,
  p_node_id uuid,
  p_document_id uuid
) returns boolean
language sql stable as $$
  select p_tree <> 'asset' and (
    exists (select 1 from app_public.published_tree t where t.id = p_node_id)
    or exists (select 1 from app_public.published_tree t where t.document_id = p_document_id)
    or exists (select 1 from app_public.published_symbol_tree t where t.id = p_node_id)
    or exists (select 1 from app_public.published_symbol_tree t where t.document_id = p_document_id)
    or (p_tree = 'symbol' and exists (
      select 1 from app_public.document_variant v
      where v.document_id = p_document_id and v.published_data is not null
    ))
    or exists (
      select 1
      from app_public.publish_operation po
      join app_public.publish p on p.id = po.publish_id
      where p.status in ('pending', 'applying')
        and po.tree in ('document', 'symbol')
        and po.target_id = any (
          array[p_node_id]
          || array(select v.id from app_public.document_variant v where v.document_id = p_document_id)
        )
    )
  )
$$;

comment on function app_private.trash_entry_live(app_public.tree_kind, uuid, uuid) is 'Whether a trashed page, symbol or template is still live: a published tree holds its node or document, a symbol still has published content, or a submitted publish has an operation on it. The document counts wherever it is published, since deleting it removes those rows too. Null ids match nothing.';
