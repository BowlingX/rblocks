create or replace function app_private.move_tree_node_relative_impl(
  p_table regclass,
  p_node_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  v_parent_id uuid;
  v_target_key text collate "C";
  v_neighbor_key text collate "C";
  v_siblings text;
  v_key text;
begin
  perform app_private.assert_permission(p_permission);
  if p_position is null then
    raise exception 'A position is required' using errcode = 'null_value_not_allowed';
  end if;

  perform app_private.lock_tree(p_table);
  if p_position = 'inside' then
    v_parent_id := p_target_id;
  else
    execute format('select parent_id, order_index from %s where id = $1', p_table)
      into v_parent_id, v_target_key using p_target_id;
    if v_target_key is null then
      raise exception 'Node % to place the node next to does not exist', p_target_id using errcode = 'BL026';
    end if;
  end if;

  v_siblings := format(
    'from %s where %s and id <> $2', p_table,
    case when v_parent_id is null then 'parent_id is null' else 'parent_id = $1' end
  );
  if p_position = 'inside' then
    execute format('select max(order_index collate "C") %s', v_siblings)
      into v_neighbor_key using v_parent_id, p_node_id;
    v_key := app_private.order_key_after(v_neighbor_key);
  elsif p_position = 'after' then
    execute format('select min(order_index collate "C") %s and order_index collate "C" > $3', v_siblings)
      into v_neighbor_key using v_parent_id, p_node_id, v_target_key;
    v_key := app_private.order_key_between(v_target_key, v_neighbor_key);
  else
    execute format('select max(order_index collate "C") %s and order_index collate "C" < $3', v_siblings)
      into v_neighbor_key using v_parent_id, p_node_id, v_target_key;
    v_key := case
      when v_neighbor_key is null then app_private.order_key_before(v_target_key)
      else app_private.order_key_between(v_neighbor_key, v_target_key)
    end;
  end if;

  if p_table = 'app_public.document_tree'::regclass then
    return app_private.move_document_node_impl(p_node_id, v_parent_id, v_key);
  end if;
  return app_private.move_tree_node_impl(p_table, p_node_id, v_parent_id, v_key, p_permission);
end;
$$ language plpgsql volatile security definer;

grant execute on function app_private.move_tree_node_relative_impl(regclass, uuid, uuid, app_public.tree_position, app_public.permission) to ":DB_ROLE_USER";


create or replace function app_public.move_tree_node_relative(
  p_node_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.move_tree_node_relative_impl('app_public.document_tree', p_node_id, p_target_id, p_position);
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_tree_node_relative(uuid, uuid, app_public.tree_position) is 'Moves a page node relative to another node and computes its order index on the server: right before or after `pTargetId` among its siblings, or inside it as its last child. A null `pTargetId` with `inside` moves the node to the end of the top level. Updates `path`, `sortPath` and `slugPath` for the node and all its descendants. Raises an error if the target does not exist or the move would create a cycle.';

grant execute on function app_public.move_tree_node_relative(uuid, uuid, app_public.tree_position) to ":DB_ROLE_USER";


create or replace function app_public.move_symbol_node_relative(
  p_node_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.move_tree_node_relative_impl('app_public.symbol_tree', p_node_id, p_target_id, p_position);
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_symbol_node_relative(uuid, uuid, app_public.tree_position) is 'Moves a symbol tree node relative to another node and computes its order index on the server: right before or after `pTargetId` among its siblings, or inside it as its last child. A null `pTargetId` with `inside` moves the node to the end of the top level. Updates paths for the node and all its descendants. Raises an error if the target does not exist or the move would create a cycle.';

grant execute on function app_public.move_symbol_node_relative(uuid, uuid, app_public.tree_position) to ":DB_ROLE_USER";


create or replace function app_public.move_template_node_relative(
  p_node_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.move_tree_node_relative_impl('app_public.template_tree', p_node_id, p_target_id, p_position);
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_template_node_relative(uuid, uuid, app_public.tree_position) is 'Moves a template tree node relative to another node and computes its order index on the server: right before or after `pTargetId` among its siblings, or inside it as its last child. A null `pTargetId` with `inside` moves the node to the end of the top level. Updates paths for the node and all its descendants. Raises an error if the target does not exist or the move would create a cycle.';

grant execute on function app_public.move_template_node_relative(uuid, uuid, app_public.tree_position) to ":DB_ROLE_USER";


create or replace function app_public.move_asset_node_relative(
  p_node_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position
) returns app_public.asset_tree as $$
declare
  result_id uuid;
  result app_public.asset_tree;
begin
  result_id := app_private.move_tree_node_relative_impl('app_public.asset_tree', p_node_id, p_target_id, p_position, p_permission => 'asset_write');
  select * into result from app_public.asset_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_asset_node_relative(uuid, uuid, app_public.tree_position) is 'Moves an asset tree node relative to another node and computes its order index on the server: right before or after `pTargetId` among its siblings, or inside it as its last child. A null `pTargetId` with `inside` moves the node to the end of the top level. Updates paths for the node and all its descendants. Raises an error if the target does not exist or the move would create a cycle.';

grant execute on function app_public.move_asset_node_relative(uuid, uuid, app_public.tree_position) to ":DB_ROLE_USER";
