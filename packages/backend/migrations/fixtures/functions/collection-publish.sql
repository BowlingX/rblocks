create or replace function app_private.collection_item_publish_op(p_item app_public.collection_item, p_unpublish boolean)
returns app_public.publish_op_kind
language sql immutable as $$
  select case
    when p_item.published_data is not null and p_item.deleted_at is not null then 'delete'
    when p_item.published_data is not null and p_unpublish then 'unpublish'
    when p_item.deleted_at is null and not p_unpublish and p_item.status <> 'published' then 'publish_content'
  end::app_public.publish_op_kind
$$;

comment on function app_private.collection_item_publish_op(app_public.collection_item, boolean) is 'The publish operation syncing an item''s live state with its draft, or taking it offline with `p_unpublish`. Null when nothing is left to do.';


-- Lives here because it reads collection items, created after the publish tables.
create or replace function app_private.publish_content_fingerprint(p_tree app_public.publish_tree_kind, p_target_id uuid)
returns jsonb
language sql stable as $$
  select case when p_tree = 'collection'
    then (select jsonb_build_object('revision', revision, 'order_index', order_index)
          from app_public.collection_item where id = p_target_id)
    else (select jsonb_build_object('content_hash', content_hash)
          from app_public.document_variant where id = p_target_id)
  end
$$;

comment on function app_private.publish_content_fingerprint(app_public.publish_tree_kind, uuid) is 'The state of a `publish_content` target that a submitted publish records: a variant''s content hash or an item''s revision and order key. Applying fails the operation when it no longer matches. Null when the target is gone.';


create or replace function app_private.collection_items_written(
  p_collection_id uuid,
  p_ids uuid[],
  p_unpublish boolean default null,
  p_data_changed boolean default true
) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
  v_publish_id uuid;
  v_queued boolean;
begin
  select * into v_collection from app_public.collection where id = p_collection_id;
  if p_data_changed then
    perform app_private.sync_item_refs(p_ids, not v_collection.publishable);
  end if;
  if not v_collection.publishable then
    perform app_private.notify_collection_changed(p_collection_id, p_ids);
    return null;
  end if;
  v_publish_id := app_private.get_or_create_current_publish();
  if v_publish_id is null then
    return null;
  end if;

  with queued as (
    select i.id, app_private.collection_item_publish_op(i, coalesce(p_unpublish, not p_data_changed and exists (
             select 1 from app_public.publish_operation po
             where po.publish_id = v_publish_id and po.tree = 'collection' and po.target_id = i.id
               and po.status = 'pending' and po.operation = 'unpublish'
           ))) as operation,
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
    returning po.id
  ),
  inserted as (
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
        updated_at = now()
    returning id
  )
  select exists (select from superseded) or exists (select from inserted) into v_queued;
  if not v_queued then
    perform app_private.notify_collection_changed(p_collection_id, p_ids);
  end if;

  perform app_private.add_publish_contributor(v_publish_id);
  return v_publish_id;
end;
$$;

comment on function app_private.collection_items_written(uuid, uuid[], boolean, boolean) is 'Follows up item writes: syncs draft references when `p_data_changed` and, in a publishable collection, queues each item''s operation in the draft publish and returns that publish (null otherwise). `p_unpublish` takes items offline, off publishes them; null keeps a pending unpublish when the write leaves the data. Writes that queue nothing announce `collection:changed`.';


create or replace function app_public.queue_collection_item_unpublish(p_id uuid)
returns app_public.publish_operation
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_item app_public.collection_item;
  v_publish_id uuid;
begin
  perform app_private.assert_content_write();
  perform app_private.begin_item_write(p_id);
  v_item := app_private.lock_collection_item(p_id, null);
  v_publish_id := app_private.collection_items_written(v_item.collection_id, array[p_id], true, false);
  return (
    select po from app_public.publish_operation po
    where po.publish_id = v_publish_id and po.tree = 'collection' and po.target_id = p_id
      and po.operation = 'unpublish' and po.status = 'pending'
  );
end;
$$;

comment on function app_public.queue_collection_item_unpublish(uuid) is 'Queues taking a live item of a publishable collection offline with the draft publish, replacing its pending publish. Returns the queued operation; null when the item is not live. Needs `content_write`.';

grant execute on function app_public.queue_collection_item_unpublish(uuid) to ":DB_ROLE_USER";


create or replace function app_public.queue_collection_item_publish(p_id uuid)
returns app_public.publish_operation
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_item app_public.collection_item;
  v_publish_id uuid;
begin
  perform app_private.assert_content_write();
  perform app_private.begin_item_write(p_id);
  v_item := app_private.lock_collection_item(p_id, null);
  if v_item.deleted_at is not null then
    return null;
  end if;
  v_publish_id := app_private.collection_items_written(v_item.collection_id, array[p_id], false, false);
  return (
    select po from app_public.publish_operation po
    where po.publish_id = v_publish_id and po.tree = 'collection' and po.target_id = p_id
      and po.operation = 'publish_content' and po.status = 'pending'
  );
end;
$$;

comment on function app_public.queue_collection_item_publish(uuid) is 'Queues making the draft of an item of a publishable collection live with the draft publish, replacing its pending unpublish, e.g. after it was taken offline. Returns the queued operation; null when the draft is live already or deleted. Needs `content_write`.';

grant execute on function app_public.queue_collection_item_publish(uuid) to ":DB_ROLE_USER";


-- Security definer: under RLS the enum quals on publish_operation only filter
-- (50-item grid page with the column: 3.2 ms invoker vs 1.9 ms definer).
create or replace function app_private.pending_collection_op(p_item_id uuid)
returns app_public.publish_op_kind
language sql stable security definer set search_path = pg_catalog, public as $$
  select po.operation
  from app_public.publish p
  join app_public.publish_operation po on po.publish_id = p.id
  where p.status = 'draft' and po.tree = 'collection' and po.target_id = p_item_id
    and po.status = 'pending' and app_public.has_permission('publish_read')
$$;

comment on function app_private.pending_collection_op(uuid) is 'The operation the draft publish holds for a collection item. Null when none or without `publish_read`.';

grant execute on function app_private.pending_collection_op(uuid) to ":DB_ROLE_USER";


-- Row-only, so the planner inlines it and by-id batches never build whole rows.
create or replace function app_public.collection_item_pending_operation(p_item app_public.collection_item)
returns app_public.publish_op_kind
language sql stable as $$
  select app_private.pending_collection_op(p_item.id)
$$;

comment on function app_public.collection_item_pending_operation(app_public.collection_item) is 'The operation queued for the item in the draft publish: `publish_content`, `unpublish` or `delete`. Null when nothing is queued or without `publish_read`.';

grant execute on function app_public.collection_item_pending_operation(app_public.collection_item) to ":DB_ROLE_USER";


create or replace function app_private.set_collection_items_live(p_ids uuid[], p_live boolean) returns void
language plpgsql volatile as $$
begin
  update app_public.collection_item
  set published_data = case when p_live then data end,
      published_order_index = case when p_live then order_index end,
      published_at = case when p_live then now() end
  where id = any (p_ids)
    and case when p_live then status <> 'published' and deleted_at is null else published_data is not null end;

  update app_private.collection_item_search
  set published_search_text = case when p_live then search_text end
  where item_id = any (p_ids)
    and published_search_text is distinct from case when p_live then search_text end;

  delete from app_private.collection_item_value
  where item_id = any (p_ids) and not in_draft;

  update app_private.collection_item_value
  set in_published = p_live
  where item_id = any (p_ids) and in_published <> p_live;

  perform app_private.set_item_refs_live(p_ids, p_live);
end;
$$;

comment on function app_private.set_collection_items_live(uuid[], boolean) is 'Makes the drafts of the given items live, or with `p_live` off takes them offline; live tree paths are left to the caller. Never pass deleted items to make live.';


-- Chunks commit separately, holding item locks one chunk at a time. Offline operations go
-- first, freeing live slug paths before items claim them.
-- 100k items: 10k-item pass 0.95 s in a tree, 0.8 s flat; rename or unpublish over 10k live descendants 0.3 s.
create or replace function app_private.apply_collection_ops(p_publish_id uuid, p_limit integer)
returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_op_ids uuid[] := array(
    select id from app_public.publish_operation
    where publish_id = p_publish_id and tree = 'collection' and status = 'pending'
    order by operation = 'publish_content', id
    limit p_limit
  );
  v_taken uuid[] := '{}';
  v_detail jsonb;
  v_live uuid[];
  v_offline uuid[];
  v_changed uuid[];
begin
  perform app_private.lock_collection_tree(c.id)
  from app_public.collection c
  where c.parent_field is not null and c.id in (
    select i.collection_id from app_public.publish_operation po
    join app_public.collection_item i on i.id = po.target_id
    where po.id = any (v_op_ids)
  )
  order by c.id;
  -- After the tree locks, as user writes do: a delete committing meanwhile is then seen below.
  perform 1 from app_public.collection_item
  where id in (select target_id from app_public.publish_operation where id = any (v_op_ids))
  order by id
  for no key update;
  loop
    begin
      with ops as (
        select po.id, po.target_id, po.operation, i.published_data is not null as was_live,
               case
                 when i.id is null
                   or not (po.operation = 'unpublish' or (i.deleted_at is not null) = (po.operation = 'delete'))
                   then 'skipped'
                 when po.operation = 'publish_content' and po.expected_prior_state is not null
                   and po.expected_prior_state is distinct from app_private.publish_content_fingerprint(po.tree, po.target_id)
                   then 'failed'
                 else 'applied'
               end::app_public.publish_op_status as outcome
        from app_public.publish_operation po
        left join app_public.collection_item i on i.id = po.target_id
        where po.id = any (v_op_ids) and po.target_id <> all (v_taken)
      ),
      marked as (
        update app_public.publish_operation po
        set status = o.outcome,
            error_reason = case o.outcome
              when 'skipped' then 'superseded: the item changed or is gone'
              when 'failed' then 'Changed after the publish was submitted'
            end,
            applied_at = now(),
            applied_by = case when o.outcome = 'applied' then s.applied_by end,
            applied_via = case when o.outcome = 'applied' then s.applied_via end,
            updated_at = now()
        from ops o
        cross join (
          select app_private.publish_submitter(p_publish_id) as applied_by,
                 app_private.publish_submitter_via(p_publish_id) as applied_via
        ) s
        where po.id = o.id
      )
      select array_agg(target_id) filter (where outcome = 'applied' and operation = 'publish_content'),
             array_agg(target_id) filter (where outcome = 'applied' and operation <> 'publish_content'),
             array_agg(id) filter (where outcome = 'applied' and (operation = 'publish_content' or was_live))
      into v_live, v_offline, v_changed
      from ops;

      perform app_private.set_collection_items_live(v_offline, false);
      perform app_private.set_collection_items_live(v_live, true);
      insert into app_private.collection_publish_moved_item (publish_id, item_id, collection)
      select p_publish_id, moved.id, refreshed.name
      from (
        select c.name, app_private.refresh_collection_paths(c.id, array_agg(i.id), true, true) as ids
        from app_public.collection_item i
        join app_public.collection c on c.id = i.collection_id and c.parent_field is not null and c.publishable
        where i.id = any (v_offline || v_live)
        group by c.id
      ) refreshed
      cross join lateral unnest(refreshed.ids) as moved(id)
      on conflict do nothing;
      perform app_private.record_collection_item_history(p_publish_id, v_changed);
      exit;
    exception when others then
      if sqlstate = 'BL015' and cardinality(v_taken) = 0 then
        get stacked diagnostics v_detail = pg_exception_detail;
        v_taken := array(select (e ->> 'itemId')::uuid from jsonb_array_elements(v_detail) e);
        update app_public.publish_operation po
        set status = 'failed',
            error_reason = format('Its live path %s belongs to another live item', e ->> 'value'),
            applied_at = now(),
            updated_at = now()
        from jsonb_array_elements(v_detail) e
        where po.id = any (v_op_ids) and po.target_id = (e ->> 'itemId')::uuid;
        continue;
      end if;
      update app_public.publish_operation
      set status = 'failed', error_reason = sqlerrm, applied_at = now(), updated_at = now()
      where id = any (v_op_ids) and target_id <> all (v_taken);
      exit;
    end;
  end loop;
  return cardinality(v_op_ids);
end;
$$;

comment on function app_private.apply_collection_ops(uuid, integer) is 'Applies up to `p_limit` pending collection operations of a publish and returns how many it took; call until it returns less than `p_limit`. Skips operations whose item is gone and fails items whose draft changed after the publish was submitted. A taken live slug path fails only its item; other errors fail the whole pass.';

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

comment on function app_private.purge_deleted_collection_items(integer) is 'Removes items deleted more than `p_retention_days` ago that are not live. Returns how many.';
