create or replace function app_private.marker_id(p_marker jsonb) returns uuid
language sql immutable as $$
  select case when pg_input_is_valid(p_marker ->> 'id', 'uuid') then (p_marker ->> 'id')::uuid end
$$;

comment on function app_private.marker_id(jsonb) is 'The id a reference marker points at; null for anything else.';


create or replace function app_private.collection_parent_id(p_data jsonb, p_field text) returns uuid
language sql immutable as $$
  select app_private.marker_id(p_data -> p_field)
$$;

comment on function app_private.collection_parent_id(jsonb, text) is 'The id the parent reference `p_field` of item data points at; null without one.';


create or replace function app_private.lock_collection_tree(p_collection_id uuid) returns void
language sql volatile as $$
  select pg_advisory_xact_lock(hashtext('app_private.collection_tree'), hashtext(p_collection_id::text))
$$;

comment on function app_private.lock_collection_tree(uuid) is 'Serializes the writes that change parents or delete items of a tree collection until the transaction ends. Taken before the item lock, never after it.';


create or replace function app_private.assert_collection_parents(p_collection_id uuid, p_ids uuid[]) returns void
language plpgsql stable as $$
declare
  v_collection app_public.collection;
  v_self uuid[];
  v_missing uuid[];
begin
  select * into v_collection from app_public.collection where id = p_collection_id;
  if v_collection.parent_field is null then
    return;
  end if;
  select
    array_agg(i.id) filter (where parent.id = i.id),
    array_agg(i.id) filter (where parent.id is distinct from i.id and (
      parent.id is null
      or i.data -> v_collection.parent_field ->> 'collection' is distinct from v_collection.name
      or not exists (
        select 1 from app_public.collection_item t
        where t.id = parent.id and t.collection_id = p_collection_id and t.deleted_at is null
      )
    ))
  into v_self, v_missing
  from app_public.collection_item i
  cross join lateral (select app_private.collection_parent_id(i.data, v_collection.parent_field) as id) parent
  where i.id = any (p_ids)
    and jsonb_typeof(i.data -> v_collection.parent_field) <> 'null';
  if v_self is not null or v_missing is not null then
    raise exception 'An item''s parent must be another item of its collection'
      using errcode = 'BL017', detail = json_build_object(
        'field', v_collection.parent_field,
        'reason', case when v_self is not null then 'self' else 'missing' end,
        'ids', coalesce(v_self, v_missing)
      )::text;
  end if;
end;
$$;

comment on function app_private.assert_collection_parents(uuid, uuid[]) is 'Raises `BL017` when an item of a tree collection names itself as parent, or a parent that is not an item of the collection or is deleted. The detail holds the field, the reason (`self` or `missing`) and the item ids.';


-- At 120k items a 32-level walk takes 0.4 ms and a reparenting save 2 ms.
create or replace function app_private.assert_collection_acyclic(p_collection_id uuid, p_id uuid) returns void
language plpgsql stable set jit = off as $$
declare
  v_field text := (select parent_field from app_public.collection where id = p_collection_id);
  v_depth integer;
  v_cycle boolean;
begin
  if v_field is null then
    return;
  end if;
  with recursive up(id, depth) as (
    select app_private.collection_parent_id(data, v_field), 1
    from app_public.collection_item where id = p_id
    union all
    select app_private.collection_parent_id(i.data, v_field), up.depth + 1
    from up
    join app_public.collection_item i on i.id = up.id
    where up.id <> p_id and up.depth <= 64
  )
  select max(depth), bool_or(id = p_id) into v_depth, v_cycle from up where id is not null;
  if v_cycle or v_depth > 64 then
    raise exception 'An item cannot be placed below itself'
      using errcode = 'BL017', detail = json_build_object(
        'field', v_field,
        'reason', case when v_cycle then 'cycle' else 'depth' end,
        'ids', json_build_array(p_id)
      )::text;
  end if;
end;
$$;

comment on function app_private.assert_collection_acyclic(uuid, uuid) is 'Raises `BL017` when the parents of an item lead back to it, or more than 64 levels up.';


create or replace function app_private.assert_collection_childless(p_collection_id uuid, p_id uuid) returns void
language plpgsql stable as $$
declare
  v_children integer;
begin
  select count(*) into v_children
  from app_public.collection c
  join app_private.collection_field f
    on f.collection_id = c.id and f.key = c.parent_field and f.retired_at is null
  join app_private.collection_item_value v on v.field_id = f.id and v.ref_value = p_id and v.in_draft
  join app_public.collection_item i on i.id = v.item_id and i.deleted_at is null
  where c.id = p_collection_id;
  if v_children > 0 then
    raise exception 'The item still has child items'
      using errcode = 'BL018', detail = json_build_object('reason', 'children', 'count', v_children)::text;
  end if;
end;
$$;

comment on function app_private.assert_collection_childless(uuid, uuid) is 'Raises `BL018` while items that are not deleted name the item as their parent, with their count in the detail.';


create or replace function app_private.without_missing_parent(p_collection_id uuid, p_data jsonb) returns jsonb
language sql stable as $$
  select case
    when c.parent_field is null or jsonb_typeof(p_data -> c.parent_field) is distinct from 'object' then p_data
    when exists (
      select 1 from app_public.collection_item t
      where t.id = app_private.collection_parent_id(p_data, c.parent_field)
        and t.collection_id = c.id and t.deleted_at is null
    ) then p_data
    else jsonb_set(p_data, array[c.parent_field], 'null')
  end
  from app_public.collection c
  where c.id = p_collection_id
$$;

comment on function app_private.without_missing_parent(uuid, jsonb) is 'Item data of a tree collection with a parent that is missing or deleted taken out, so the item becomes a root.';


create or replace function app_private.null_dangling_parents(p_collection_id uuid) returns void
language plpgsql volatile as $$
declare
  v_ids uuid[];
begin
  with repaired as (
    update app_public.collection_item i
    set data = jsonb_set(i.data, array[c.parent_field], 'null'),
        revision = i.revision + 1,
        updated_at = now()
    from app_public.collection c
    where c.id = p_collection_id
      and c.parent_field is not null
      and i.collection_id = c.id
      and i.deleted_at is null
      and jsonb_typeof(i.data -> c.parent_field) = 'object'
      and not exists (
        select 1 from app_public.collection_item t
        where t.id = app_private.collection_parent_id(i.data, c.parent_field)
          and t.collection_id = c.id and t.deleted_at is null
      )
    returning i.id
  )
  select array_agg(id) into v_ids from repaired;
  if v_ids is not null then
    perform app_private.index_collection_items(v_ids, false);
  end if;
end;
$$;

comment on function app_private.null_dangling_parents(uuid) is 'Makes items of a tree collection whose parent is missing or deleted roots. Runs after a reindex, without a session, so no publish operations are queued for the repaired drafts.';
