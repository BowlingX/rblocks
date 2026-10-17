create or replace function app_private.writable_collection(p_name text) returns app_public.collection
language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
begin
  perform app_private.assert_content_write();
  select * into v_collection from app_public.collection where name = p_name;
  if not found then
    raise exception 'Collection % does not exist', p_name using errcode = 'P0002';
  end if;
  if v_collection.retired_at is not null then
    raise exception 'Collection % is no longer defined by the app', p_name using errcode = 'BL012';
  end if;
  return v_collection;
end;
$$;

comment on function app_private.writable_collection(text) is 'The active collection `p_name` after the `content_write` check; raises for unknown or retired collections.';


create or replace function app_private.begin_collection_write(
  p_collection_id uuid,
  p_delete boolean default false
) returns app_public.collection
language plpgsql volatile as $$
declare
  v_collection app_public.collection;
  v_rule_target boolean;
begin
  perform app_private.lock_index_spec(p_shared => true);
  select * into v_collection from app_public.collection where id = p_collection_id;
  v_rule_target := p_delete and app_private.is_delete_rule_target(v_collection.name);
  if v_rule_target then
    perform pg_advisory_xact_lock(hashtext('app_private.apply_delete_rules'));
  end if;
  if v_collection.publishable or v_rule_target then
    perform app_private.get_or_create_current_publish();
  end if;
  return v_collection;
end;
$$;

comment on function app_private.begin_collection_write(uuid, boolean) is 'Takes the locks an item write needs before its tree and item locks, in one order for every writer, and returns the collection as read under them: the shared index spec lock, deletes in a collection that delete rules target one after the other, then the draft publish, created when missing, when the write can append to it.';


create or replace function app_private.begin_item_write(p_id uuid, p_delete boolean default false)
returns app_public.collection
language sql volatile as $$
  select app_private.begin_collection_write(i.collection_id, p_delete)
  from app_public.collection_item i where i.id = p_id
$$;

comment on function app_private.begin_item_write(uuid, boolean) is 'Runs `begin_collection_write` for the collection of item `p_id`; null for an unknown item.';


create or replace function app_private.collection_write_schema(p_collection text, p_item uuid)
returns table (name text, hash text, data_schema jsonb)
language sql stable security definer set search_path = pg_catalog, public as $$
  select c.name, c.data_schema_hash, c.data_schema
  from app_public.collection c
  where app_public.has_permission('content_write')
    and (c.name = p_collection or c.id = (select i.collection_id from app_public.collection_item i where i.id = p_item));
$$;

comment on function app_private.collection_write_schema(text, uuid) is 'The data schema validating a write to collection `p_collection` or item `p_item`. Empty without `content_write`.';

grant execute on function app_private.collection_write_schema(text, uuid) to ":DB_ROLE_USER";


create or replace function app_private.lock_collection_item(p_id uuid, p_revision integer)
returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_item app_public.collection_item;
begin
  perform app_private.assert_content_write();
  select * into v_item from app_public.collection_item where id = p_id for no key update;
  if not found then
    raise exception 'Collection item % does not exist', p_id using errcode = 'P0002';
  end if;
  if p_revision is not null and v_item.revision <> p_revision then
    raise exception 'Collection item % changed since revision %', p_id, p_revision
      using errcode = 'BL011', detail = v_item.revision::text;
  end if;
  if exists (select 1 from app_public.collection where id = v_item.collection_id and retired_at is not null) then
    raise exception 'The collection of item % is no longer defined by the app', p_id using errcode = 'BL012';
  end if;
  return v_item;
end;
$$;

comment on function app_private.lock_collection_item(uuid, integer) is 'Locks an item for a write after the `content_write` check. Raises when it is missing, retired or past `p_revision` (`BL011`, current revision in the detail); a null revision skips that check.';


create or replace function app_public.create_collection_item(
  p_collection text,
  p_data jsonb,
  p_order_index text default null
) returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection := app_private.writable_collection(p_collection);
  v_id uuid;
begin
  v_collection := app_private.begin_collection_write(v_collection.id);
  if v_collection.parent_field is not null or (v_collection.sortable and p_order_index is null) then
    perform app_private.lock_collection_tree(v_collection.id);
  end if;
  insert into app_public.collection_item (collection_id, data, order_index, draft_is_live, created_by, updated_by)
  values (
    v_collection.id,
    app_private.without_gone_rule_refs(v_collection.id, p_data),
    case when v_collection.sortable then coalesce(p_order_index, (app_private.next_order_keys(v_collection.id, 1))[1]) end,
    not v_collection.publishable,
    app_public.current_user_id(),
    app_public.current_user_id()
  )
  returning id into v_id;
  perform app_private.assert_collection_parents(v_collection.id, array[v_id]);
  perform app_private.index_collection_items(array[v_id], false);
  if v_collection.parent_field is not null then
    perform app_private.refresh_collection_paths(v_collection.id, array[v_id], false, true);
  end if;
  perform app_private.collection_items_written(v_collection.id, array[v_id]);
  return (select i from app_public.collection_item i where i.id = v_id);
end;
$$;

comment on function app_public.create_collection_item(text, jsonb, text) is 'Adds an item to a collection. A sortable collection places it at `pOrderIndex`, or last when omitted. References to deleted items in `onDelete: remove` fields are dropped. Needs `content_write`.';


create or replace function app_public.update_collection_item(
  p_id uuid,
  p_data jsonb,
  p_revision integer
) returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
  v_tree_id uuid;
  v_item app_public.collection_item;
begin
  perform app_private.assert_content_write();
  v_collection := app_private.begin_item_write(p_id);
  p_data := app_private.without_gone_rule_refs(v_collection.id, p_data);
  select v_collection.id into v_tree_id
  from app_public.collection_item i
  where i.id = p_id and (
    i.data -> v_collection.parent_field is distinct from p_data -> v_collection.parent_field
    or i.data -> v_collection.slug_field is distinct from p_data -> v_collection.slug_field
    -- Without a revision a concurrent move is not caught below, so trees always lock.
    or (p_revision is null and v_collection.parent_field is not null)
  );
  if v_tree_id is not null then
    perform app_private.lock_collection_tree(v_tree_id);
  end if;
  v_item := app_private.lock_collection_item(p_id, p_revision);
  if v_item.data = p_data then
    return v_item;
  end if;
  update app_public.collection_item
  set data = p_data,
      revision = revision + 1,
      updated_at = now(),
      updated_by = app_public.current_user_id()
  where id = p_id
  returning * into v_item;
  if v_tree_id is not null then
    perform app_private.assert_collection_parents(v_tree_id, array[p_id]);
    perform app_private.assert_collection_acyclic(v_tree_id, p_id);
  end if;
  perform app_private.index_collection_items(array[p_id], false);
  if v_tree_id is not null then
    perform app_private.refresh_collection_paths(v_tree_id, array[p_id], false, true);
  end if;
  perform app_private.collection_items_written(v_item.collection_id, array[p_id]);
  if not v_collection.publishable then
    perform app_private.audit_collection_items('COLLECTION_ITEM_UPDATED', array[p_id]);
  end if;
  return v_item;
end;
$$;

comment on function app_public.update_collection_item(uuid, jsonb, integer) is 'Replaces an item''s draft data if still at `pRevision`; unchanged data is a no-op. In a tree a new parent must be another item of the collection outside the item''s subtree, at most 64 levels deep (`BL017`), and the slug path must be free (`BL015`). References to deleted items in `onDelete: remove` fields are dropped, also when restoring an earlier version. Needs `content_write`.';


create or replace function app_private.set_collection_item_deleted(
  p_id uuid,
  p_revision integer,
  p_deleted boolean,
  p_data jsonb default null,
  p_target_parent_id uuid default null,
  p_restore_to_root boolean default false
) returns app_public.collection_item
language plpgsql volatile as $$
declare
  v_collection app_public.collection;
  v_tree app_public.collection;
  v_item app_public.collection_item;
  v_ids uuid[];
  v_data jsonb;
  v_parent uuid;
begin
  perform app_private.assert_content_write();
  v_collection := app_private.begin_item_write(p_id, p_deleted);
  if v_collection.parent_field is not null then
    v_tree := v_collection;
    perform app_private.lock_collection_tree(v_tree.id);
  end if;
  v_item := app_private.lock_collection_item(p_id, p_revision);
  if (v_item.deleted_at is not null) = p_deleted then
    return v_item;
  end if;

  if p_deleted then
    v_ids := app_private.collection_delete_ids(array[p_id]);
    if cardinality(v_ids) > 10000 then
      raise exception 'Deleting the item would delete more than 10000 items below it'
        using errcode = 'BL019', detail = json_build_object('count', cardinality(v_ids))::text;
    end if;
    perform 1 from app_public.collection_item where id = any (v_ids) order by id for no key update;
    update app_public.collection_item
    set deleted_at = now(),
        deleted_by = app_public.current_user_id(),
        path = null,
        sort_path = null,
        slug_path = null,
        revision = revision + 1,
        updated_at = now(),
        updated_by = app_public.current_user_id()
    where id = any (v_ids) and deleted_at is null;
    perform app_private.apply_delete_rules(v_item.collection_id, v_ids);
  else
    v_data := coalesce(p_data, v_item.data);
    v_ids := array[p_id];
    if v_tree.id is not null then
      if p_restore_to_root then
        v_data := jsonb_set(v_data, array[v_tree.parent_field], 'null');
      elsif p_target_parent_id is not null then
        v_data := jsonb_set(v_data, array[v_tree.parent_field], jsonb_build_object(
          '$item', true, 'collection', v_tree.name, 'id', p_target_parent_id
        ));
      else
        v_parent := app_private.collection_parent_id(v_data, v_tree.parent_field);
        if v_parent is not null and not exists (
          select 1 from app_public.collection_item t
          where t.id = v_parent and t.collection_id = v_tree.id and t.deleted_at is null
        ) then
          raise exception 'Parent % of restored item % no longer exists; pass a target parent', v_parent, p_id
            using errcode = 'BL020';
        end if;
      end if;
      with recursive cascade (id) as (
        select p_id
        union
        select i.id
        from cascade c
        join app_public.collection_item i
          on i.collection_id = v_tree.id and i.deleted_at = v_item.deleted_at
          and app_private.collection_parent_id(i.data, v_tree.parent_field) = c.id
      )
      select array_agg(id) into v_ids from cascade;
    end if;
    perform 1 from app_public.collection_item where id = any (v_ids) order by id for no key update;
    update app_public.collection_item
    set deleted_at = null,
        deleted_by = null,
        data = app_private.without_gone_rule_refs(collection_id, case when id = p_id then v_data else data end),
        revision = revision + 1,
        updated_at = now(),
        updated_by = app_public.current_user_id()
    where id = any (v_ids);
    if v_tree.id is not null then
      perform app_private.assert_collection_parents(v_tree.id, v_ids);
      perform app_private.assert_collection_acyclic(v_tree.id, p_id);
    end if;
  end if;

  perform app_private.index_collection_items(v_ids, false);
  if v_tree.id is not null and not p_deleted then
    perform app_private.refresh_collection_paths(v_tree.id, v_ids, false, true);
  end if;
  perform app_private.collection_items_written(v_item.collection_id, v_ids);
  perform app_private.audit_collection_items(
    case when p_deleted then 'COLLECTION_ITEM_DELETED' else 'COLLECTION_ITEM_RESTORED' end::app_public.audit_action,
    array[p_id]);
  return (select i from app_public.collection_item i where i.id = p_id);
end;
$$;

comment on function app_private.set_collection_item_deleted(uuid, integer, boolean, jsonb, uuid, boolean) is 'Deletes or restores an item''s draft at `p_revision`, backing `deleteCollectionItem` and `restoreCollectionItem`. Tree deletes take up to 10,000 descendants along (`BL019`); restoring below a gone parent raises `BL020` without `p_target_parent_id` or `p_restore_to_root`.';


create or replace function app_public.delete_collection_item(p_id uuid, p_revision integer)
returns app_public.collection_item
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.set_collection_item_deleted(p_id, p_revision, true)
$$;

comment on function app_public.delete_collection_item(uuid, integer) is 'Deletes an item''s draft if still at `pRevision`, in trees with its descendants. Publishable items stay live until the deletion is published. Needs `content_write`.';


create or replace function app_public.restore_collection_item(
  p_id uuid,
  p_revision integer,
  p_data jsonb default null,
  p_target_parent_id uuid default null,
  p_restore_to_root boolean default false
)
returns app_public.collection_item
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.set_collection_item_deleted(p_id, p_revision, false, p_data, p_target_parent_id, p_restore_to_root)
$$;

comment on function app_public.restore_collection_item(uuid, integer, jsonb, uuid, boolean) is 'Restores a deleted item''s draft if still at `pRevision`, with the descendants deleted along with it. `pData` replaces its data, e.g. when another item took a unique value meanwhile. When its tree parent is gone, pass `pTargetParentId` or `pRestoreToRoot`. Needs `content_write`.';


create or replace function app_public.purge_collection_item(p_id uuid, p_revision integer)
returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_item app_public.collection_item := app_private.lock_collection_item(p_id, p_revision);
begin
  if v_item.deleted_at is null or v_item.published_data is not null then
    raise exception 'Only deleted items that are not live can be deleted permanently'
      using errcode = 'BL016';
  end if;
  perform app_private.audit_collection_items('COLLECTION_ITEM_PURGED', array[p_id]);
  delete from app_public.collection_item where id = p_id;
  perform app_private.notify_collection_changed(v_item.collection_id, array[p_id]);
  return v_item;
end;
$$;

comment on function app_public.purge_collection_item(uuid, integer) is 'Permanently deletes a deleted item that is not live, if still at `pRevision`. References to it then read as missing. Needs `content_write`.';


create or replace function app_public.move_collection_item(p_id uuid, p_order_index text)
returns app_public.collection_item
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
  v_tree_id uuid;
  v_item app_public.collection_item;
begin
  perform app_private.assert_content_write();
  v_collection := app_private.begin_item_write(p_id);
  if v_collection.parent_field is not null then
    v_tree_id := v_collection.id;
    perform app_private.lock_collection_tree(v_tree_id);
  end if;
  v_item := app_private.lock_collection_item(p_id, null);
  if not v_collection.sortable then
    raise exception 'Items of this collection keep no manual order' using errcode = 'BL013';
  end if;
  update app_public.collection_item
  set order_index = p_order_index,
      updated_at = now(),
      updated_by = app_public.current_user_id()
  where id = p_id
  returning * into v_item;
  if v_tree_id is not null then
    perform app_private.refresh_collection_paths(v_tree_id, array[p_id], false, true);
  end if;
  perform app_private.collection_items_written(v_item.collection_id, array[p_id], p_data_changed => false);
  perform app_private.audit_collection_items('COLLECTION_ITEM_MOVED', array[p_id]);
  return v_item;
end;
$$;

comment on function app_public.move_collection_item(uuid, text) is 'Moves an item of a sortable collection to the fractional order key `pOrderIndex`, computed by the client between its new neighbours. Last move wins. Needs `content_write`.';


create or replace function app_public.import_collection_items(p_collection text, p_items jsonb) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_collection app_public.collection := app_private.writable_collection(p_collection);
  v_ids uuid[];
  v_keys text[];
begin
  v_collection := app_private.begin_collection_write(v_collection.id);
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 10000 then
    raise exception 'An import takes an array of at most 10000 items' using errcode = 'BL013';
  end if;
  if v_collection.parent_field is not null or v_collection.sortable then
    perform app_private.lock_collection_tree(v_collection.id);
  end if;
  if v_collection.sortable then
    v_keys := app_private.next_order_keys(v_collection.id, jsonb_array_length(p_items));
  end if;
  with inserted as (
    insert into app_public.collection_item (collection_id, data, order_index, draft_is_live, created_by, updated_by)
    select v_collection.id,
      case when v_collection.delete_rules = '[]' then item.value
        else app_private.without_gone_rule_refs(v_collection.id, item.value) end,
      v_keys[item.n], not v_collection.publishable,
      app_public.current_user_id(), app_public.current_user_id()
    from jsonb_array_elements(p_items) with ordinality as item(value, n)
    order by item.n
    returning id
  )
  select array_agg(id order by id) into v_ids from inserted;
  if v_ids is null then
    return 0;
  end if;
  perform app_private.assert_collection_parents(v_collection.id, v_ids);
  perform app_private.index_collection_items(v_ids, false);
  if v_collection.parent_field is not null then
    perform app_private.refresh_collection_paths(v_collection.id, v_ids, false, true);
  end if;
  perform app_private.collection_items_written(v_collection.id, v_ids);
  return cardinality(v_ids);
end;
$$;

comment on function app_public.import_collection_items(text, jsonb) is 'Adds up to 10,000 items to a collection in one statement, in the given order. Returns how many were added. References to deleted items in `onDelete: remove` fields are dropped. Needs `content_write`.';
