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

create or replace function app_public.publish_operation_deleted_node(
  op app_public.publish_operation
) returns app_public.published_tree
language plpgsql stable security definer set search_path = pg_catalog, public as $$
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
      when v_state ? 'slug_path' then v_state->>'slug_path'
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

grant execute on function app_public.publish_operation_deleted_node(app_public.publish_operation) to ":DB_ROLE_USER";

-- One set-based pass instead of per-op computed columns (each copied the whole
-- op row). 10k-page seed: 501-op region delete 0.9 ms, 2000-variant content
-- publish 3.6 ms, index scans only. 250k collection ops in two collections: 52 ms.
create or replace function app_public.publish_affected_targets(
  p app_public.publish
) returns app_public.publish_affected_targets
language sql stable security definer set search_path = pg_catalog, public as $$
  with recursive ops as (
    select po.tree, po.operation, po.target_id, po.expected_prior_state, po.before_tree_state
    from app_public.publish_operation po
    where po.publish_id = p.id and po.status = 'applied' and po.tree in ('document', 'symbol')
  ),
  content as (
    select o.tree, o.target_id as variant_id, v.document_id
    from ops o
    join app_public.document_variant v on v.id = o.target_id
    where o.operation in ('publish_content', 'unpublish')
  ),
  -- before_tree_state holds the published path at apply start; pages that were
  -- never published fall back to the path the delete trigger recorded.
  tree_ops as (
    select
      pt.slug_path as path,
      case
        when o.operation = 'delete'
          then coalesce(o.before_tree_state, o.expected_prior_state)->>'slug_path'
        when o.operation in ('move', 'rename_slug')
          then nullif(o.before_tree_state->>'slug_path', pt.slug_path)
      end as previous_path
    from ops o
    left join app_public.published_tree pt on pt.id = o.target_id
    where o.tree = 'document' and o.operation not in ('publish_content', 'unpublish')
  ),
  page_paths as (
    select pt.slug_path as path, false as subtree
    from content c
    join app_public.published_tree pt on pt.document_id = c.document_id
    where c.tree = 'document' and pt.slug_path is not null
    union all
    select t.path, t.previous_path is not null from tree_ops t where t.path is not null
    union all
    select t.previous_path, true from tree_ops t where t.previous_path is not null
  ),
  collection_items as (
    select po.payload->>'collection' as name, po.target_id as id
    from app_public.publish_operation po
    where po.publish_id = p.id and po.status = 'applied' and po.tree = 'collection'
    union all
    select m.collection, m.item_id
    from app_private.collection_publish_moved_item m
    where m.publish_id = p.id
  ),
  collection_counts as (
    select ci.name, count(*) as changed from collection_items ci group by 1
  ),
  symbols as (
    select c.document_id from content c where c.tree = 'symbol'
    union
    select coalesce(st.document_id, nullif(o.expected_prior_state->>'document_id', '')::uuid)
    from ops o
    left join app_public.symbol_tree st on st.id = o.target_id
    where o.tree = 'symbol' and o.operation not in ('publish_content', 'unpublish')
  ),
  -- A moved or renamed node changes the live path of every symbol below it.
  symbol_tree_ops as (
    select ps.id, ps.node_type, ps.slug_path,
           nullif(o.before_tree_state->>'slug_path', ps.slug_path) as previous_path
    from ops o
    left join app_public.published_symbol_tree ps on ps.id = o.target_id
    where o.tree = 'symbol' and o.operation in ('move', 'rename_slug', 'delete')
  ),
  moved_symbols as (
    select t.id, t.node_type, t.slug_path, t.previous_path
    from symbol_tree_ops t
    where t.slug_path is not null and t.previous_path is not null
    union all
    select c.id, c.node_type, c.slug_path, m.previous_path || '/' || c.slug
    from moved_symbols m
    join app_public.published_symbol_tree c on c.parent_id = m.id
  ),
  symbol_paths as (
    select ps.slug_path as path
    from app_public.published_symbol_tree ps
    join symbols s on s.document_id = ps.document_id
    union
    select m.slug_path from moved_symbols m where m.node_type = 'symbol'
    union
    select m.previous_path from moved_symbols m where m.node_type = 'symbol'
    union
    select t.previous_path from symbol_tree_ops t where t.slug_path is null and t.previous_path is not null
  )
  select
    (select array_agg(distinct path order by path) from page_paths),
    (select array_agg(distinct path order by path) from page_paths where subtree),
    (select array_agg(distinct variant_id order by variant_id) from content),
    (select array_agg(document_id order by document_id) from symbols where document_id is not null),
    (select array_agg(path order by path) from symbol_paths),
    (select array_agg(c.name order by c.name) from collection_counts c),
    (
      select array_agg(distinct ci.id order by ci.id)
      from collection_items ci
      join collection_counts c on c.name = ci.name and c.changed <= 1000
    ),
    (select array_agg(c.name order by c.name) from collection_counts c where c.changed > 1000),
    exists (select from ops o where o.tree = 'document')
$$;

comment on function app_public.publish_affected_targets(app_public.publish) is 'Pages (by their live path), subtrees, variants, symbols, collections and collection items the applied operations of this publish touched, and whether page listings changed, for cache invalidation.';

grant execute on function app_public.publish_affected_targets(app_public.publish) to ":DB_ROLE_USER";
