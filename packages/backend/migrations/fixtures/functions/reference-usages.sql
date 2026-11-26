-- Definer: `ltree <@` is not leakproof, so under RLS subtree lookups cannot use the gist index.
create or replace function app_public.tree_node_usages(
  p_node_ids uuid[],
  p_dangling_only boolean default true
)
returns setof app_public.content_ref as $$
declare
  v_trees app_public.tree_kind[];
  v_tree app_public.tree_kind;
  v_paths ltree[];
  v_documents uuid[];
  v_assets uuid[];
begin
  perform app_private.assert_permission('content_read');

  select array_agg(distinct n.tree), array_agg(n.path) into v_trees, v_paths
  from app_private.content_tree_node n
  where n.id = any (p_node_ids);

  if cardinality(v_trees) > 1 then
    raise exception 'pNodeIds takes the nodes of one tree' using errcode = 'BL013';
  end if;
  v_tree := v_trees[1];
  if v_tree is null then
    return;
  end if;
  if v_tree = 'asset' then
    perform app_private.assert_permission('asset_read');
    select array_agg(distinct t.asset_id) into v_assets
    from app_public.asset_tree t
    where t.path <@ any (v_paths) and t.asset_id is not null
      and not (p_dangling_only and exists (
        select 1 from app_public.asset_tree o
        where o.asset_id = t.asset_id and not o.path <@ any (v_paths)
      ));
  else
    select array_agg(distinct t.document_id) into v_documents
    from app_private.content_tree_node t
    where t.tree = v_tree and t.path <@ any (v_paths) and t.document_id is not null
      and not (p_dangling_only and exists (
        select 1 from app_private.content_tree_node o
        where o.document_id = t.document_id
          and not (o.tree = v_tree and o.path <@ any (v_paths))
      ));
  end if;

  if v_assets is null and v_documents is null then
    return;
  end if;

  -- Dynamic so each call plans with the actual arrays; a cached generic plan cannot hash them.
  return query execute
    'select ref.*
     from app_public.content_ref ref
     left join app_public.document_variant v on v.id = ref.variant_id
     left join app_public.document doc on doc.id = v.document_id
     left join app_public.collection_item src on src.id = ref.source_item_id
     where (ref.asset_id = any ($1) or ref.document_id = any ($2))
       and (
         (doc.deleted_at is null and doc.id is not null and not doc.id = any ($2))
         or (src.id is not null and src.deleted_at is null)
       )
     order by ref.variant_id, ref.source_item_id, ref.id'
  using coalesce(v_assets, '{}'), coalesce(v_documents, '{}');
end;
$$ language plpgsql stable strict security definer set search_path = pg_catalog, public;

comment on function app_public.tree_node_usages(uuid[], boolean) is 'The references to the given page, symbol, template or asset tree nodes (with their subtrees), ordered by referencing variant or collection item. With `pDanglingOnly` (default) only those a delete of all these nodes would break: targets a tree node outside the subtrees keeps alive are skipped. References from documents inside the subtrees or in the trash, and from deleted collection items, are always skipped. Unknown nodes are ignored; empty without a known node. Nodes of several trees fail with `BL013`. Requires `content_read`, plus `asset_read` for asset nodes.';

grant execute on function app_public.tree_node_usages(uuid[], boolean) to ":DB_ROLE_USER";
