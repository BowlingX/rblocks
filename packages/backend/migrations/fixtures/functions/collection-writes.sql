create or replace function app_private.deleted_item(p_id uuid, p_index integer) returns jsonb
language sql stable as $$
  select jsonb_build_object('itemId', i.id, 'title', i.data ->> c.title_field, 'index', p_index)
  from app_public.collection_item i
  join app_public.collection c on c.id = i.collection_id
  where i.id = p_id
$$;

comment on function app_private.deleted_item(uuid, integer) is 'One `BL022` detail entry: the deleted item, its draft title and the position of the write that named it.';


create or replace function app_private.lock_written_items(
  p_collection_id uuid,
  p_ids uuid[],
  p_revisions integer[] default '{}'
) returns void
language plpgsql volatile as $$
declare
  v_bad record;
begin
  if cardinality(p_ids) <> (select count(distinct w.id) from unnest(p_ids) as w(id)) then
    raise exception 'A write names an item twice' using errcode = 'BL013';
  end if;
  perform 1 from app_public.collection_item i where i.id = any (p_ids) order by i.id for no key update;
  select w.n, w.id, i.revision, i.id is null or i.collection_id <> p_collection_id as missing,
    i.deleted_at is not null as deleted
  into v_bad
  from unnest(p_ids, p_revisions) with ordinality as w(id, revision, n)
  left join app_public.collection_item i on i.id = w.id
  where i.id is null or i.collection_id <> p_collection_id or i.deleted_at is not null
    or w.revision <> i.revision
  order by w.n
  limit 1;
  if not found then
    return;
  elsif v_bad.missing then
    raise exception 'Collection item % does not exist', v_bad.id using errcode = 'BL023';
  elsif v_bad.deleted then
    raise exception 'Collection item % is deleted', v_bad.id using errcode = 'BL022',
      detail = jsonb_build_array(app_private.deleted_item(v_bad.id, v_bad.n::integer - 1))::text;
  end if;
  raise exception 'Collection item % changed', v_bad.id
    using errcode = 'BL011', detail = json_build_object('revision', v_bad.revision)::text;
end;
$$;

comment on function app_private.lock_written_items(uuid, uuid[], integer[]) is 'Locks the items `p_ids` in id order. Raises when one is missing or in another collection (`BL023`), deleted (`BL022`) or past its entry in `p_revisions` (`BL011`); a null revision skips that check.';


-- At 100k items: 10k creates 2.0 s, 10k changed updates 1.1 s, 10k unchanged 40 ms, 1k reparents in a 10k tree 0.2 s.
create or replace function app_private.write_collection_items(
  p_collection text,
  p_creates jsonb,
  p_updates jsonb default '[]'
) returns table (created uuid[], changed uuid[])
language plpgsql volatile security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_collection app_public.collection := app_private.writable_collection(p_collection);
  v_ids uuid[];
  v_keys text[];
  v_moved uuid[];
  v_placed uuid[];
  v_written uuid[];
  v_id uuid;
begin
  v_collection := app_private.begin_collection_write(v_collection.id);
  if jsonb_typeof(p_creates) <> 'array' or jsonb_typeof(p_updates) <> 'array'
    or jsonb_array_length(p_creates) + jsonb_array_length(p_updates) > 10000 then
    raise exception 'A write takes at most 10000 items' using errcode = 'BL013';
  end if;
  if v_collection.parent_field is not null or (v_collection.sortable and jsonb_array_length(p_creates) > 0) then
    perform app_private.lock_collection_tree(v_collection.id);
  end if;
  v_ids := array(
    select (p_updates -> u.n ->> 'id')::uuid from generate_series(0, jsonb_array_length(p_updates) - 1) as u(n) order by u.n
  );
  perform app_private.lock_written_items(v_collection.id, v_ids);

  with input as (
    select w.id, app_private.without_gone_rule_refs(v_collection.delete_rules, p_updates -> (w.n::integer - 1) -> 'data') as data
    from unnest(v_ids) with ordinality as w(id, n)
  ),
  updated as (
    update app_public.collection_item i
    set data = input.data,
        revision = i.revision + 1,
        updated_at = now(),
        updated_by = app_public.current_user_id()
    from input
    where i.id = input.id and i.data is distinct from input.data
    returning i.id,
      old.data -> v_collection.parent_field is distinct from new.data -> v_collection.parent_field as moved,
      old.data -> v_collection.slug_field is distinct from new.data -> v_collection.slug_field as renamed
  )
  select coalesce(array_agg(u.id order by u.id), '{}'),
    coalesce(array_agg(u.id order by u.id) filter (where u.moved), '{}'),
    coalesce(array_agg(u.id order by u.id) filter (where u.moved or u.renamed), '{}')
  into changed, v_moved, v_placed
  from updated u;

  if v_collection.sortable and jsonb_array_length(p_creates) > 0 then
    v_keys := app_private.next_order_keys(v_collection.id, jsonb_array_length(p_creates));
  end if;
  with fresh as materialized (
    select uuidv7() as id, f.n from generate_series(0, jsonb_array_length(p_creates) - 1) as f(n) order by f.n
  ),
  inserted as (
    insert into app_public.collection_item (id, collection_id, data, order_index, draft_is_live, created_by, updated_by)
    select f.id, v_collection.id, app_private.without_gone_rule_refs(v_collection.delete_rules, p_creates -> f.n),
      v_keys[f.n + 1], not v_collection.publishable,
      app_public.current_user_id(), app_public.current_user_id()
    from fresh f
    order by f.n
  )
  select coalesce(array_agg(f.id order by f.n), '{}') into created from fresh f;

  v_written := created || changed;
  if cardinality(v_written) = 0 then
    return next;
    return;
  end if;
  perform app_private.assert_collection_parents(v_collection.id, created || v_moved);
  foreach v_id in array v_moved loop
    perform app_private.assert_collection_acyclic(v_collection.id, v_id);
  end loop;
  perform app_private.index_collection_items(v_written, false);
  v_placed := created || v_placed;
  if v_collection.parent_field is not null and cardinality(v_placed) > 0 then
    perform app_private.refresh_collection_paths(v_collection.id, v_placed, false, true);
  end if;
  perform app_private.collection_items_written(v_collection.id, v_written);
  if not v_collection.publishable and cardinality(changed) > 0 then
    perform app_private.audit_collection_items('COLLECTION_ITEM_UPDATED', changed);
  end if;
  return next;
end;
$$;

comment on function app_private.write_collection_items(text, jsonb, jsonb) is 'Adds the items `p_creates` (data objects, in order) and replaces the drafts of `p_updates` (`{id, data}`) in one set-based write of at most 10,000 items, with the follow-ups of single writes. Returns the created ids in input order and the ids whose data changed; unchanged updates keep their revision.';

grant execute on function app_private.write_collection_items(text, jsonb, jsonb) to ":DB_ROLE_USER";


create or replace function app_private.upsert_key_holders(p_field app_private.index_field, p_items jsonb)
returns table (n integer, text_value text, ref_value uuid, holder_id uuid)
language sql stable as $$
  select distinct on (item.n) item.n::integer, r.text_value, r.ref_value, coalesce(t.item_id, u.item_id)
  from jsonb_array_elements(p_items) with ordinality as item(value, n)
  left join lateral app_private.value_rows(array[p_field], item.value) as r on true
  left join app_private.collection_item_value t
    on t.field_id = p_field.id and t.uniq and t.text_value = r.text_value
  left join app_private.collection_item_value u
    on u.field_id = p_field.id and u.uniq and u.ref_value = r.ref_value
  order by item.n, r.text_value nulls last, r.ref_value nulls last
$$;

comment on function app_private.upsert_key_holders(app_private.index_field, jsonb) is 'The key (text or reference value) each data object of `p_items` gives the unique field `p_field`, and the item holding it in its draft or live data. Null keys and holders when there are none.';


create or replace function app_private.begin_collection_patch(p_collection text, p_id uuid, p_revision integer)
returns jsonb
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection := app_private.writable_collection(p_collection);
begin
  v_collection := app_private.begin_collection_write(v_collection.id);
  if v_collection.parent_field is not null then
    perform app_private.lock_collection_tree(v_collection.id);
  end if;
  perform app_private.lock_written_items(v_collection.id, array[p_id], array[p_revision]);
  return (select i.data from app_public.collection_item i where i.id = p_id);
end;
$$;

comment on function app_private.begin_collection_patch(text, uuid, integer) is 'Takes the locks a patch of item `p_id` needs and returns its draft. Raises when the item is missing or in another collection (`BL023`), deleted (`BL022`) or past `p_revision` (`BL011`); a null revision patches the current draft.';

grant execute on function app_private.begin_collection_patch(text, uuid, integer) to ":DB_ROLE_USER";


-- Upserts take the tree lock so concurrent ones serialize; plain writes racing them end in BL011 or BL015.
create or replace function app_private.begin_collection_items(p_collection text, p_key text, p_items jsonb)
returns table (key text, id uuid, data jsonb)
language plpgsql volatile security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_collection app_public.collection := app_private.writable_collection(p_collection);
  v_field app_private.index_field;
  v_holders uuid[];
  v_texts text[];
  v_refs uuid[];
  v_deleted jsonb;
begin
  v_collection := app_private.begin_collection_write(v_collection.id);
  if p_key is not null then
    v_field := app_private.indexed_field(v_collection.id, p_key);
    if not v_field.is_unique then
      raise exception 'Field % is not unique', p_key using errcode = 'BL013';
    end if;
  end if;
  if v_collection.parent_field is not null or v_collection.sortable or p_key is not null then
    perform app_private.lock_collection_tree(v_collection.id);
  end if;
  if p_key is null then
    return;
  end if;
  select array_agg(h.holder_id order by h.n), array_agg(h.text_value order by h.n), array_agg(h.ref_value order by h.n)
  into v_holders, v_texts, v_refs
  from app_private.upsert_key_holders(v_field, p_items) h;
  perform 1 from app_public.collection_item i where i.id = any (v_holders) order by i.id for no key update;
  if exists (
    select 1 from unnest(v_holders, v_texts, v_refs) as h(holder_id, text_value, ref_value)
    where h.holder_id is not null and not exists (
      select 1 from app_private.collection_item_value v
      where v.item_id = h.holder_id and v.field_id = v_field.id and v.uniq
        and (v.text_value = h.text_value or v.ref_value = h.ref_value)
    )
  ) then
    raise exception 'An upsert key moved to another item' using errcode = 'BL011';
  end if;
  select jsonb_agg(app_private.deleted_item(i.id, h.n::integer - 1) order by h.n) into v_deleted
  from unnest(v_holders) with ordinality as h(holder_id, n)
  join app_public.collection_item i on i.id = h.holder_id
  where i.deleted_at is not null;
  if v_deleted is not null then
    raise exception 'An upsert key belongs to a deleted item' using errcode = 'BL022', detail = v_deleted::text;
  end if;
  return query
  select coalesce(h.text_value, h.ref_value::text), i.id, i.data
  from unnest(v_texts, v_refs, v_holders) with ordinality as h(text_value, ref_value, holder_id, n)
  left join app_public.collection_item i on i.id = h.holder_id
  order by h.n;
end;
$$;

comment on function app_private.begin_collection_items(text, text, jsonb) is 'Takes the locks a batch write to collection `p_collection` needs. With the unique field `p_key` it returns, for each data object of `p_items`, its key and the item holding it with its draft, locked; `BL013` when the field is not unique, `BL022` when a deleted item holds a key. Without `p_key` it returns nothing.';

grant execute on function app_private.begin_collection_items(text, text, jsonb) to ":DB_ROLE_USER";


create or replace function app_private.repeated_unique_values(p_collection text, p_items jsonb)
returns table (n integer, key text, first_n integer, slug_path boolean)
language sql stable security definer set search_path = pg_catalog, public set jit = off as $$
  with target as (
    select app_private.writable_collection(p_collection) as c offset 0
  ),
  items as (
    select item.n::integer - 1 as n, item.value
    from jsonb_array_elements(p_items) with ordinality as item(value, n)
  ),
  found as (
    select items.n, f.key, false as slug_path, r.text_value, r.ref_value
    from target
    cross join lateral (select app_private.collection_fields((target.c).id) as list offset 0) as fields
    cross join items
    cross join lateral app_private.value_rows(fields.list, items.value) as r
    join app_private.index_field f on f.id = r.field_id
    where r.uniq and num_nonnulls(r.text_value, r.ref_value) > 0
    union all
    select items.n, (target.c).slug_field, true, items.value ->> (target.c).slug_field,
      app_private.collection_parent_id(items.value, (target.c).parent_field)
    from target
    cross join items
    where (target.c).parent_field is not null and items.value ->> (target.c).slug_field is not null
  ),
  ranked as (
    select found.n, found.key, found.slug_path,
      min(found.n) over (partition by found.key, found.slug_path, found.text_value, found.ref_value) as first_n
    from found
  )
  select distinct ranked.n, ranked.key, ranked.first_n, ranked.slug_path
  from ranked
  where ranked.n > ranked.first_n
  order by ranked.n, ranked.key
  limit 50
$$;

comment on function app_private.repeated_unique_values(text, jsonb) is 'The unique values, and in a tree the slug paths, that a data object of `p_items` repeats from an earlier one: its 0-based index, the field key, the index of the first object holding the value and whether the repeat is a slug path; at most 50.';

grant execute on function app_private.repeated_unique_values(text, jsonb) to ":DB_ROLE_USER";
