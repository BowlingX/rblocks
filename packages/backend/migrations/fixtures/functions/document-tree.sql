create or replace function app_public.add_tree_node(
  p_parent_id uuid,
  p_slug text,
  p_document_id uuid default null,
  p_order_index text default 'a0',
  p_metadata jsonb default '{}'
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.add_tree_node_impl(
    'app_public.document_tree', p_parent_id, p_slug, p_document_id, p_order_index, null, p_metadata
  );
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.add_tree_node(uuid, text, uuid, text, jsonb) is 'Creates a new page node under the given parent. Automatically computes the materialized `path` and `slugPath`. Pass `null` as parent to create a root-level node.';

grant execute on function app_public.add_tree_node(uuid, text, uuid, text, jsonb) to ":DB_ROLE_USER";


create or replace function app_public.move_tree_node(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.move_tree_node_impl(
    'app_public.document_tree', p_node_id, p_new_parent_id, p_new_order_index
  );
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_tree_node(uuid, uuid, text) is 'Moves a page node to a new parent (or to root level if `null`). Updates `path` and `slugPath` for the node and all its descendants. Optionally sets a new order index. Raises an error if the move would create a cycle.';

grant execute on function app_public.move_tree_node(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.reorder_tree_node(
  p_node_id uuid,
  p_new_order_index text
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.reorder_tree_node_impl(
    'app_public.document_tree', p_node_id, p_new_order_index
  );
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.reorder_tree_node(uuid, text) is 'Updates the order index of a page node to change its position among siblings.';

grant execute on function app_public.reorder_tree_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_tree_node_slug(
  p_node_id uuid,
  p_new_slug text
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.rename_tree_node_slug_impl(
    'app_public.document_tree', p_node_id, p_new_slug
  );
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.rename_tree_node_slug(uuid, text) is 'Renames the slug of a page node. Updates the `slugPath` for the node and all its descendants.';

grant execute on function app_public.rename_tree_node_slug(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.delete_tree_node(
  p_node_id uuid
) returns uuid as $$
  select app_private.delete_tree_node_impl('app_public.document_tree', p_node_id)
$$ language sql volatile strict;

comment on function app_public.delete_tree_node(uuid) is 'Deletes a page node. All descendant nodes are removed via cascade.';

grant execute on function app_public.delete_tree_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.tree_children(
  p_parent_id uuid default null
) returns setof app_public.document_tree
stable parallel safe rows 10
begin atomic
  select * from app_public.document_tree dt
  where (p_parent_id is null and dt.parent_id is null)
     or dt.parent_id = p_parent_id
  order by dt.order_index;
end;

comment on function app_public.tree_children(uuid) is 'Returns the direct children of a page node, ordered by `orderIndex`. Pass `null` to get root-level nodes.';

grant execute on function app_public.tree_children(uuid) to ":DB_ROLE_ANON";


create or replace function app_public.fetch_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.document_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.document_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.document_tree dt
    where
      case
        when root_path is null then true
        else dt.path <@ root_path
      end
      and case
        when p_max_depth is null then true
        when root_path is null then nlevel(dt.path) <= p_max_depth
        else nlevel(dt.path) - root_depth <= p_max_depth
      end
    order by dt.sort_path;
end;
$$ language plpgsql stable parallel safe rows 100;

comment on function app_public.fetch_subtree(uuid, int) is 'Returns all page nodes in a subtree as a flat list, ordered for depth-first traversal. Pass `null` as root to get the entire tree. Use `max_depth` to limit traversal depth.';

grant execute on function app_public.fetch_subtree(uuid, int) to ":DB_ROLE_ANON";


create or replace function app_public.resolve_tree_path(
  p_url_path text
) returns app_public.document_tree
stable parallel safe strict
begin atomic
  select dt.*
  from app_public.document_tree dt
  where dt.slug_path = replace(replace(trim(both '/' from p_url_path), '/', '.'), '-', '_')::ltree;
end;

comment on function app_public.resolve_tree_path(text) is 'Resolves a URL path (e.g. `/products/widgets`) to a page node. Leading and trailing slashes are stripped before conversion to internal slug path format.';

grant execute on function app_public.resolve_tree_path(text) to ":DB_ROLE_ANON";
