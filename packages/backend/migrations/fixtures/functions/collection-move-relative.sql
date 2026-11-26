create or replace function app_private.collection_key_before(
  p_collection app_public.collection,
  p_parent_id uuid,
  p_key text
) returns text
language sql stable as $$
  select app_private.order_key_between((
    select max(i.order_index) from app_public.collection_item i
    where i.collection_id = p_collection.id and i.order_index < p_key
      and app_private.collection_parent_id(i.data, p_collection.parent_field) is not distinct from p_parent_id
  ), p_key)
$$;

comment on function app_private.collection_key_before(app_public.collection, uuid, text) is 'The order key right before key `p_key` among the items below `p_parent_id` (null: the top level) of a sortable collection. Callers hold the collection''s tree lock.';


create or replace function app_public.move_collection_item_relative(
  p_id uuid,
  p_target_id uuid,
  p_position app_public.tree_position,
  p_revision integer default null
) returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
  v_item app_public.collection_item;
  v_target app_public.collection_item;
  v_parent uuid;
  v_reparented boolean;
  v_data jsonb;
  v_key text;
begin
  perform app_private.assert_content_write();
  if p_position is null then
    raise exception 'A position is required' using errcode = 'null_value_not_allowed';
  end if;
  v_collection := app_private.begin_item_write(p_id);
  perform app_private.lock_collection_tree(v_collection.id);
  v_item := app_private.lock_collection_item(p_id, p_revision);
  if v_item.deleted_at is not null then
    raise exception 'Collection item % is deleted', p_id using errcode = 'BL022',
      detail = jsonb_build_array(app_private.deleted_item(p_id, 0))::text;
  end if;
  if not v_collection.sortable and (v_collection.parent_field is null or p_position <> 'inside') then
    raise exception 'Items of this collection keep no manual order' using errcode = 'BL013';
  end if;

  if p_position = 'inside' then
    if v_collection.parent_field is null and p_target_id is not null then
      raise exception 'Only items of a tree go inside another item' using errcode = 'BL013';
    end if;
    v_parent := p_target_id;
  else
    select * into v_target from app_public.collection_item
    where id = p_target_id and collection_id = v_collection.id and deleted_at is null;
    if not found then
      raise exception 'Collection item % to place the item next to does not exist', p_target_id
        using errcode = 'BL023';
    end if;
    v_parent := app_private.collection_parent_id(v_target.data, v_collection.parent_field);
  end if;

  v_reparented := v_collection.parent_field is not null
    and app_private.collection_parent_id(v_item.data, v_collection.parent_field) is distinct from v_parent;
  v_data := case
    when v_reparented then jsonb_set(v_item.data, array[v_collection.parent_field],
      app_private.collection_parent_ref(v_collection.name, v_parent))
    else v_item.data
  end;
  if v_collection.sortable then
    v_key := case
      when p_position = 'before' and v_target.order_index is not null
        then app_private.collection_key_before(v_collection, v_parent, v_target.order_index)
      else app_private.place_collection_order_key(v_collection, v_data, v_target.order_index, p_id)
    end;
  end if;
  if not v_reparented and v_key is not distinct from v_item.order_index then
    return v_item;
  end if;

  update app_public.collection_item
  set data = v_data,
      order_index = coalesce(v_key, order_index),
      revision = revision + v_reparented::integer,
      updated_at = now(),
      updated_by = app_public.current_user_id()
  where id = p_id
  returning * into v_item;
  if v_reparented then
    perform app_private.assert_collection_parents(v_collection.id, array[p_id]);
    perform app_private.assert_collection_acyclic(v_collection.id, p_id);
    perform app_private.index_collection_items(array[p_id], false);
  end if;
  if v_collection.parent_field is not null then
    perform app_private.refresh_collection_paths(v_collection.id, array[p_id], false, true);
  end if;
  perform app_private.collection_items_written(v_collection.id, array[p_id], p_data_changed => v_reparented);
  perform app_private.audit_collection_items('COLLECTION_ITEM_MOVED', array[p_id]);
  return v_item;
end;
$$;

comment on function app_public.move_collection_item_relative(uuid, uuid, app_public.tree_position, integer) is 'Moves an item relative to another item of its collection and computes its order key on the server: right before or after `pTargetId` among its siblings, or inside it as its last child. A null `pTargetId` with `inside` moves the item to the end of the top level. In a tree a new parent must lie outside the item''s subtree, at most 64 levels deep (`BL017`); trees that keep no manual order take only `inside`, and flat ones refuse moves (`BL013`). Fails with `BL011` once the item moved on from `pRevision`; a null revision skips that check. Needs `content_write`.';

grant execute on function app_public.move_collection_item_relative(uuid, uuid, app_public.tree_position, integer) to ":DB_ROLE_USER";
