create or replace function app_private.collection_item_publish_op(p_item app_public.collection_item, p_unpublish boolean)
returns app_public.publish_op_kind
language sql immutable as $$
  select case
    when p_item.published_data is not null and p_item.deleted_at is not null then 'delete'
    when p_item.published_data is not null and p_unpublish then 'unpublish'
    when p_item.deleted_at is null and not p_unpublish and p_item.status <> 'published' then 'publish_content'
  end::app_public.publish_op_kind
$$;

comment on function app_private.collection_item_publish_op(app_public.collection_item, boolean) is 'The publish operation that brings an item''s live state in line with its draft, or with no live state at all when `p_unpublish` is set. Null when nothing is left to do.';


create or replace function app_private.collection_items_written(
  p_collection_id uuid,
  p_ids uuid[],
  p_unpublish boolean default false,
  p_data_changed boolean default true
) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
  v_publish_id uuid;
begin
  select * into v_collection from app_public.collection where id = p_collection_id;
  if p_data_changed then
    perform app_private.sync_item_refs(p_ids, not v_collection.publishable);
  end if;
  if not v_collection.publishable then
    perform pg_notify('collection:changed', json_build_object('event', 'changed', 'id', p_collection_id)::text);
    return null;
  end if;
  v_publish_id := app_private.get_or_create_current_publish();
  if v_publish_id is null then
    return null;
  end if;

  with queued as (
    select i.id, app_private.collection_item_publish_op(i, p_unpublish) as operation,
           jsonb_build_object('collection', v_collection.name, 'title', i.data->>v_collection.title_field) as payload
    from app_public.collection_item i
    where i.id = any (p_ids)
  ),
  superseded as (
    update app_public.publish_operation po
    set status = 'skipped',
        error_reason = coalesce('superseded by ' || q.operation, 'superseded: nothing left to publish'),
        updated_at = now()
    from queued q
    where po.publish_id = v_publish_id and po.tree = 'collection' and po.target_id = q.id
      and po.status = 'pending' and po.operation is distinct from q.operation
  )
  insert into app_public.publish_operation (publish_id, tree, operation, target_id, payload, created_by)
  select v_publish_id, 'collection', q.operation, q.id, q.payload, app_public.current_user_id()
  from queued q
  where q.operation is not null
  on conflict (publish_id, tree, target_id, operation) do update
  set payload = excluded.payload,
      status = 'pending',
      error_reason = null,
      created_by = excluded.created_by,
      created_via = excluded.created_via,
      updated_at = now();

  perform app_private.add_publish_contributor(v_publish_id);
  return v_publish_id;
end;
$$;

comment on function app_private.collection_items_written(uuid, uuid[], boolean, boolean) is 'Follows up a write to the given items, syncing their draft references when `p_data_changed`. A publishable collection brings the draft publish in line with them, queueing the operation each item needs and skipping its other pending ones, and returns the draft publish. Any other collection makes the references live, announces the change on `collection:changed` and returns null, as does a write outside a user session.';


create or replace function app_public.queue_collection_item_unpublish(p_id uuid)
returns app_public.publish_operation
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_item app_public.collection_item := app_private.lock_collection_item(p_id, null);
  v_publish_id uuid := app_private.collection_items_written(v_item.collection_id, array[p_id], true, false);
begin
  return (
    select po from app_public.publish_operation po
    where po.publish_id = v_publish_id and po.tree = 'collection' and po.target_id = p_id
      and po.operation = 'unpublish' and po.status = 'pending'
  );
end;
$$;

comment on function app_public.queue_collection_item_unpublish(uuid) is 'Queues taking a live item of a publishable collection offline with the draft publish, replacing its pending publish. Returns the queued operation; null when the item is not live. Needs `content_write`.';

grant execute on function app_public.queue_collection_item_unpublish(uuid) to ":DB_ROLE_USER";


create or replace function app_private.set_collection_items_live(p_ids uuid[], p_live boolean) returns void
language plpgsql volatile as $$
begin
  update app_public.collection_item
  set published_data = case when p_live then data end,
      published_search_text = case when p_live then search_text end,
      published_order_index = case when p_live then order_index end,
      published_at = case when p_live then now() end
  where id = any (p_ids)
    and case when p_live then status <> 'published' else published_data is not null end;

  delete from app_private.collection_item_value
  where item_id = any (p_ids) and not in_draft;

  update app_private.collection_item_value
  set in_published = p_live
  where item_id = any (p_ids) and in_published <> p_live;

  perform app_private.set_item_refs_live(p_ids, p_live);
end;
$$;

comment on function app_private.set_collection_items_live(uuid[], boolean) is 'Makes the draft of the given items live, copying data, order, search vector, values and references, or with `p_live` off takes them offline. Never pass deleted items to make live.';


-- No per-op retry: copying columns and flipping flags has no per-item failure to isolate.
-- Chunks commit separately, so a large publish holds item locks one chunk at a time.
create or replace function app_private.apply_collection_ops(p_publish_id uuid, p_limit integer)
returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_op_ids uuid[] := array(
    select id from app_public.publish_operation
    where publish_id = p_publish_id and tree = 'collection' and status = 'pending'
    limit p_limit
  );
  v_live uuid[];
  v_offline uuid[];
begin
  begin
    with ops as (
      select po.id, po.target_id, po.operation, exists (
        select 1 from app_public.collection_item i
        where i.id = po.target_id
          and (po.operation = 'unpublish' or (i.deleted_at is not null) = (po.operation = 'delete'))
      ) as applies
      from app_public.publish_operation po
      where po.id = any (v_op_ids)
    ),
    marked as (
      update app_public.publish_operation po
      set status = case when o.applies then 'applied' else 'skipped' end::app_public.publish_op_status,
          error_reason = case when not o.applies then 'superseded: the item changed or is gone' end,
          applied_at = now(),
          applied_by = case when o.applies then s.applied_by end,
          applied_via = case when o.applies then s.applied_via end,
          updated_at = now()
      from ops o
      cross join (
        select app_private.publish_submitter(p_publish_id) as applied_by,
               app_private.publish_submitter_via(p_publish_id) as applied_via
      ) s
      where po.id = o.id
    )
    select array_agg(target_id) filter (where applies and operation = 'publish_content'),
           array_agg(target_id) filter (where applies and operation <> 'publish_content')
    into v_live, v_offline
    from ops;

    perform app_private.set_collection_items_live(v_live, true);
    perform app_private.set_collection_items_live(v_offline, false);
  exception when others then
    update app_public.publish_operation
    set status = 'failed', error_reason = sqlerrm, applied_at = now(), updated_at = now()
    where id = any (v_op_ids);
  end;
  return cardinality(v_op_ids);
end;
$$;

comment on function app_private.apply_collection_ops(uuid, integer) is 'Applies up to `p_limit` pending collection item operations of a publish in one pass and returns how many it took; call it until it returns less than `p_limit`. Skips operations whose item is gone or no longer matches them, such as a deletion restored since. When the pass fails, its operations fail together with the error.';

grant execute on function app_private.apply_collection_ops(uuid, integer) to ":DB_ROLE_USER";


create or replace function app_private.purge_deleted_collection_items(p_retention_days integer) returns integer
language sql volatile as $$
  with purged as (
    delete from app_public.collection_item
    where deleted_at < now() - make_interval(days => p_retention_days)
      and published_data is null
    returning 1
  )
  select count(*)::integer from purged
$$;

comment on function app_private.purge_deleted_collection_items(integer) is 'Removes items deleted more than `p_retention_days` ago that are no longer live, with their values. Returns how many were removed.';
