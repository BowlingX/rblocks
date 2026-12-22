create or replace function app_public.add_asset_node(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.asset_tree_node_type default 'folder',
  p_asset_id uuid default null,
  p_order_index text default null,
  p_name text default ''
) returns app_public.asset_tree as $$
declare
  result_id uuid;
  result app_public.asset_tree;
begin
  if p_asset_id is not null then
    perform app_private.assert_asset_linkable(p_asset_id);
  end if;

  result_id := app_private.add_tree_node_impl(
    'app_public.asset_tree', p_parent_id, p_slug, p_asset_id, p_order_index, p_node_type::text, p_name,
    p_ref_column => 'asset_id', p_permission => 'asset_write'
  );
  select * into result from app_public.asset_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.add_asset_node(uuid, text, app_public.asset_tree_node_type, uuid, text, text) is 'Creates a new asset tree node (folder or asset) under the given parent. A folder without `pSlug` takes one derived from `pName`. Asset nodes are normally created by the upload mutations.';

grant execute on function app_public.add_asset_node(uuid, text, app_public.asset_tree_node_type, uuid, text, text) to ":DB_ROLE_USER";


create or replace function app_public.move_asset_node(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns app_public.asset_tree as $$
declare
  result_id uuid;
  result app_public.asset_tree;
begin
  result_id := app_private.move_tree_node_impl(
    'app_public.asset_tree', p_node_id, p_new_parent_id, p_new_order_index,
    p_permission => 'asset_write'
  );
  select * into result from app_public.asset_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_asset_node(uuid, uuid, text) is 'Moves an asset tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle.';

grant execute on function app_public.move_asset_node(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.reorder_asset_node(
  p_node_id uuid,
  p_new_order_index text
) returns app_public.asset_tree as $$
declare
  result_id uuid;
  result app_public.asset_tree;
begin
  result_id := app_private.reorder_tree_node_impl(
    'app_public.asset_tree', p_node_id, p_new_order_index,
    p_permission => 'asset_write'
  );
  select * into result from app_public.asset_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.reorder_asset_node(uuid, text) is 'Updates the order index of an asset tree node to change its position among siblings.';

grant execute on function app_public.reorder_asset_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_asset_node_slug(
  p_node_id uuid,
  p_new_slug text
) returns app_public.asset_tree as $$
declare
  result_id uuid;
  result app_public.asset_tree;
begin
  result_id := app_private.rename_tree_node_slug_impl(
    'app_public.asset_tree', p_node_id, p_new_slug,
    p_permission => 'asset_write'
  );
  select * into result from app_public.asset_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.rename_asset_node_slug(uuid, text) is 'Renames the slug of an asset tree node. Updates the `slugPath` for the node and all its descendants.';

grant execute on function app_public.rename_asset_node_slug(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_asset_node_name(
  p_node_id uuid,
  p_new_name text
) returns app_public.asset_tree as $$
declare
  user_id text := current_setting('jwt.claims.user_id', true);
  current_slug text;
  current_type text;
  derived_slug text := app_private.slugify(p_new_name);
  result app_public.asset_tree;
begin
  perform app_private.assert_permission('asset_write');

  select slug, node_type into strict current_slug, current_type
  from app_public.asset_tree where id = p_node_id;

  if current_type = 'folder' and derived_slug <> '' and derived_slug is distinct from current_slug then
    perform app_private.rename_tree_node_slug_impl(
      'app_public.asset_tree', p_node_id, derived_slug, p_permission => 'asset_write'
    );
  end if;

  update app_public.asset_tree
  set name = p_new_name, updated_by = user_id, updated_at = now()
  where id = p_node_id;

  select * into result from app_public.asset_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile strict security definer set search_path = pg_catalog, public;

comment on function app_public.rename_asset_node_name(uuid, text) is 'Updates the display name of an asset tree node. Folders also take a slug derived from the new name (kept when the name has no URL-safe characters); assets keep the slug of their uploaded file.';

grant execute on function app_public.rename_asset_node_name(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.delete_asset_node(
  p_node_id uuid
) returns uuid as $$
  select app_private.delete_tree_node_impl('app_public.asset_tree', p_node_id, 'asset_write')
$$ language sql volatile strict;

comment on function app_public.delete_asset_node(uuid) is 'Deletes an asset tree node. Descendants are removed via cascade; unreferenced assets are soft-deleted.';

grant execute on function app_public.delete_asset_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.asset_children(
  p_parent_id uuid default null
) returns setof app_public.asset_tree
stable parallel safe rows 10
begin atomic
  select * from app_public.asset_tree dt
  where (p_parent_id is null and dt.parent_id is null)
     or dt.parent_id = p_parent_id
  order by dt.order_index, dt.id;
end;

comment on function app_public.asset_children(uuid) is 'Returns the direct children of an asset tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes.';

grant execute on function app_public.asset_children(uuid) to ":DB_ROLE_USER";


create or replace function app_public.fetch_asset_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.asset_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.asset_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.asset_tree dt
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
    order by dt.sort_path, dt.id;
end;
$$ language plpgsql stable parallel safe rows 100;

comment on function app_public.fetch_asset_subtree(uuid, int) is 'Returns all asset tree nodes in a subtree as a flat list, ordered for depth-first traversal.';

grant execute on function app_public.fetch_asset_subtree(uuid, int) to ":DB_ROLE_USER";


create or replace function app_public.resolve_asset_path(
  p_url_path text
) returns app_public.asset_tree
stable parallel safe strict
begin atomic
  select dt.*
  from app_public.asset_tree dt
  where dt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_asset_path(text) is 'Resolves a slash-separated path (e.g. `marketing/hero.png`) to an asset tree node.';

grant execute on function app_public.resolve_asset_path(text) to ":DB_ROLE_USER";
