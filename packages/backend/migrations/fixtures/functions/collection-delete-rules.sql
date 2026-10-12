create or replace function app_private.is_item_ref_to(p_value jsonb, p_ids uuid[], p_collection text) returns boolean
language sql immutable as $$
  select coalesce(
    jsonb_typeof(p_value) = 'object'
      and p_value -> '$item' = 'true'
      and p_value ->> 'collection' = p_collection
      and app_private.marker_id(p_value) = any (p_ids),
    false
  )
$$;

comment on function app_private.is_item_ref_to(jsonb, uuid[], text) is 'Whether a value is a reference marker to one of the items `p_ids` of the collection `p_collection`; ids compare as uuids, whatever their case.';


create or replace function app_private.without_item_refs(p_data jsonb, p_fields text[], p_ids uuid[], p_collection text) returns jsonb
language plpgsql immutable as $$
declare
  v_field text;
  v_value jsonb;
begin
  foreach v_field in array p_fields loop
    v_value := p_data -> v_field;
    if jsonb_typeof(v_value) = 'array' then
      p_data := jsonb_set(p_data, array[v_field], coalesce(
        (select jsonb_agg(entry order by n)
         from jsonb_array_elements(v_value) with ordinality as list(entry, n)
         where not app_private.is_item_ref_to(entry, p_ids, p_collection)),
        '[]'
      ));
    elsif app_private.is_item_ref_to(v_value, p_ids, p_collection) then
      p_data := jsonb_set(p_data, array[v_field], 'null');
    end if;
  end loop;
  return p_data;
end;
$$;

comment on function app_private.without_item_refs(jsonb, text[], uuid[], text) is 'Item data with the references to the items `p_ids` of `p_collection` taken out of the top-level fields `p_fields`: a single reference becomes null, a list loses the entry.';


-- The cap keeps a delete one bounded transaction: 1k publishable referring items take
-- 94 ms, 10k take 0.9 s, mostly reindexing and queueing their publish operations.
create or replace function app_private.apply_delete_rules(p_collection_id uuid, p_ids uuid[]) returns void
language plpgsql volatile set jit = off as $$
declare
  v_rule jsonb := jsonb_build_array(jsonb_build_object(
    'target', (select name from app_public.collection where id = p_collection_id)
  ));
  v_target text := v_rule -> 0 ->> 'target';
  v_referrers uuid[];
  v_changed uuid[];
  v_group record;
begin
  if not exists (
    select 1 from app_public.collection where retired_at is null and delete_rules @> v_rule
  ) then
    return;
  end if;

  select array_agg(distinct i.id order by i.id) into v_referrers
  from app_public.content_ref ref
  join app_public.collection_item i on i.id = ref.source_item_id and i.deleted_at is null
  join app_public.collection c on c.id = i.collection_id and c.retired_at is null and c.delete_rules @> v_rule
  where ref.item_id = any (p_ids) and ref.in_draft;
  if v_referrers is null then
    return;
  end if;
  if cardinality(v_referrers) > 10000 then
    raise exception 'Too many items reference the deleted items to remove their references at once'
      using errcode = 'BL019', detail = json_build_object('count', cardinality(v_referrers))::text;
  end if;
  perform 1 from app_public.collection_item where id = any (v_referrers) order by id for no key update;

  with targets as (
    select ref.source_item_id as id, array_agg(ref.item_id) as ids
    from app_public.content_ref ref
    where ref.item_id = any (p_ids) and ref.in_draft
    group by ref.source_item_id
  ),
  rewritten as (
    select i.id, app_private.without_item_refs(i.data, rules.fields, t.ids, v_target) as data
    from targets t
    join app_public.collection_item i on i.id = t.id and i.deleted_at is null
    cross join lateral (
      select array_agg(rule ->> 'field') as fields
      from app_public.collection c, jsonb_array_elements(c.delete_rules) rule
      where c.id = i.collection_id and c.retired_at is null and rule ->> 'target' = v_target
    ) rules
    where rules.fields is not null
  ),
  updated as (
    update app_public.collection_item i
    set data = w.data,
        revision = i.revision + 1,
        updated_at = now(),
        updated_by = app_public.current_user_id()
    from rewritten w
    where i.id = w.id and i.data <> w.data
    returning i.id
  )
  select array_agg(id) into v_changed from updated;
  if v_changed is null then
    return;
  end if;

  perform app_private.index_collection_items(v_changed, false);
  for v_group in
    select i.collection_id, array_agg(i.id) as ids, exists (
      select 1 from app_public.publish_operation po
      join app_public.publish p on p.id = po.publish_id and p.status = 'draft'
      where po.tree = 'collection' and po.target_id = i.id
        and po.status = 'pending' and po.operation = 'unpublish'
    ) as unpublishing
    from app_public.collection_item i
    where i.id = any (v_changed)
    group by i.collection_id, unpublishing
  loop
    if v_group.collection_id = p_collection_id then
      perform app_private.refresh_collection_paths(p_collection_id, v_group.ids, false);
    end if;
    perform app_private.collection_items_written(v_group.collection_id, v_group.ids, p_unpublish => v_group.unpublishing);
  end loop;
end;
$$;

comment on function app_private.apply_delete_rules(uuid, uuid[]) is 'Takes the references to the deleted items `p_ids` out of the drafts of the items whose rule fields hold them, in the same transaction, and queues what their publish needs; a pending unpublish stays. Raises `BL019` for more than 10,000 referring items.';


create or replace function app_private.without_gone_rule_refs(p_collection_id uuid, p_data jsonb) returns jsonb
language plpgsql stable as $$
declare
  v_rule record;
  v_gone uuid[];
begin
  for v_rule in
    select rule ->> 'field' as field, rule ->> 'target' as target
    from app_public.collection c, jsonb_array_elements(c.delete_rules) rule
    where c.id = p_collection_id
  loop
    select array_agg(app_private.marker_id(entry)) into v_gone
    from jsonb_path_query(p_data -> v_rule.field, 'lax $[*]') entry
    where entry ->> 'collection' = v_rule.target
      and app_private.marker_id(entry) is not null
      and not exists (
        select 1 from app_public.collection_item t
        where t.id = app_private.marker_id(entry) and t.deleted_at is null
      );
    if v_gone is not null then
      p_data := app_private.without_item_refs(p_data, array[v_rule.field], v_gone, v_rule.target);
    end if;
  end loop;
  return p_data;
end;
$$;

comment on function app_private.without_gone_rule_refs(uuid, jsonb) is 'Item data with the references in rule fields to items that are deleted or gone taken out, e.g. for an item restored after its referenced items were deleted.';
