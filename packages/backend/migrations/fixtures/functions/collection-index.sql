create or replace function app_private.collection_typed_value(
  p_kind text,
  p_value jsonb,
  out text_value text,
  out num_value double precision,
  out time_value timestamptz,
  out bool_value boolean,
  out ref_value uuid
)
language sql stable parallel safe as $$
  select
    case when p_kind = 'text' and json_type = 'string' then left(raw, 512) end,
    case when p_kind = 'number' and json_type = 'number' and pg_input_is_valid(raw, 'double precision')
      then raw::double precision end,
    case when p_kind = 'time' and json_type = 'string' and pg_input_is_valid(time_raw, 'timestamptz')
      then time_raw::timestamptz end,
    case when p_kind = 'boolean' and json_type = 'boolean' then raw::boolean end,
    case when p_kind = 'uuid' and json_type = 'string' and pg_input_is_valid(raw, 'uuid') then raw::uuid end
  from (
    select jsonb_typeof(p_value) as json_type, p_value #>> '{}' as raw,
      case when p_value #>> '{}' ~ '^\d{4}-\d{2}-\d{2}$' then (p_value #>> '{}') || 'T00:00:00Z'
        else p_value #>> '{}' end as time_raw
  ) as value
$$;

comment on function app_private.collection_typed_value(text, jsonb) is 'A JSON value in the value-index column of a field kind, all null when it does not fit: text cut to 512 characters, a plain date read as midnight UTC.';


create or replace function app_private.collection_search_vector(p_collection_id uuid, p_data jsonb) returns tsvector
language sql stable parallel safe set jit = off as $$
  select app_private.leaves_search_vector(array(
    select leaf
    from app_public.collection c
    join app_private.search_spec s on s.owner_kind = 'collection' and s.owner_name = c.name
    cross join lateral app_private.search_leaves(p_data, s.entries) as leaf
    where c.id = p_collection_id
  ))
$$;

comment on function app_private.collection_search_vector(uuid, jsonb) is 'The search vector of collection item data, by its collection''s synced search spec.';


create or replace function app_private.tg__collection_item_search_insert() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  insert into app_private.collection_item_search (item_id, collection_id, search_text)
  select n.id, n.collection_id, app_private.collection_search_vector(n.collection_id, n.data)
  from inserted n;
  return null;
end;
$$;

comment on function app_private.tg__collection_item_search_insert() is 'Adds the draft search vectors of the items a statement inserted.';


create or replace function app_private.tg__collection_item_search_update() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  update app_private.collection_item_search
  set search_text = app_private.collection_search_vector(new.collection_id, new.data)
  where item_id = new.id;
  return null;
end;
$$;

comment on function app_private.tg__collection_item_search_update() is 'Keeps an item''s draft search vector in line with its changed data.';


create or replace function app_private.collection_value_rows(p_collection_id uuid, p_data jsonb)
returns table (
  field_id   integer,
  uniq       boolean,
  text_value text,
  num_value  double precision,
  time_value timestamptz,
  bool_value boolean,
  ref_value  uuid
)
language sql stable parallel safe as $$
  with valued as (
    select distinct f.id as field_id, f.is_unique as uniq, typed.*
    from app_private.collection_field f
    cross join lateral unnest(f.paths) as p
    cross join lateral jsonb_path_query(p_data, p, '{}', true) as found(value)
    cross join lateral app_private.collection_typed_value(f.kind, found.value) as typed
    where f.collection_id = p_collection_id
      and f.retired_at is null
      and num_nonnulls(typed.text_value, typed.num_value, typed.time_value, typed.bool_value, typed.ref_value) > 0
  )
  select * from valued
  union all
  select f.id, f.is_unique, null, null, null, null, null
  from app_private.collection_field f
  where f.collection_id = p_collection_id
    and f.retired_at is null
    and not f.multiple
    and not exists (select 1 from valued v where v.field_id = f.id)
$$;

comment on function app_private.collection_value_rows(uuid, jsonb) is 'The value-index rows of item data: every typed value of every active indexed field, and one empty row for a single-valued field without a value. Values that do not fit the field''s kind are left out.';


create or replace function app_private.value_conflict(
  p_item_id uuid,
  p_field text,
  p_value text,
  p_ref boolean,
  p_holder_id uuid
) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'itemId', p_item_id,
    'field', p_field,
    'value', p_value,
    'ref', p_ref,
    'holderId', p_holder_id,
    'holderTitle', (
      select holder.data ->> c.title_field
      from app_public.collection_item holder
      join app_public.collection c on c.id = holder.collection_id
      where holder.id = p_holder_id
    )
  )
$$;

comment on function app_private.value_conflict(uuid, text, text, boolean, uuid) is 'One entry of the `BL015` detail: the item, the field key, the value it wanted, whether that is a reference, and the item holding it with its draft title.';


create or replace function app_private.unique_conflicts(p_ids uuid[], p_published boolean)
returns jsonb
language sql stable as $$
  with fresh as (
    select i.id as item_id, r.field_id, r.text_value, r.ref_value,
      coalesce(r.text_value, r.ref_value::text) as value, r.ref_value is not null as ref
    from app_public.collection_item i
    cross join lateral app_private.collection_value_rows(
      i.collection_id,
      case when p_published then i.published_data when i.deleted_at is null then i.data end
    ) as r
    where i.id = any (p_ids) and r.uniq and coalesce(r.text_value, r.ref_value::text) is not null
  ),
  taken as (
    select f.item_id, f.field_id, f.value, f.ref, o.item_id as holder_id
    from fresh f
    join app_private.collection_item_value o
      on o.field_id = f.field_id and o.uniq and o.text_value = f.text_value and o.item_id <> f.item_id
    union
    select f.item_id, f.field_id, f.value, f.ref, o.item_id
    from fresh f
    join app_private.collection_item_value o
      on o.field_id = f.field_id and o.uniq and o.ref_value = f.ref_value and o.item_id <> f.item_id
    union
    select f.item_id, f.field_id, f.value, f.ref, other.item_id
    from fresh f
    join fresh other
      on other.field_id = f.field_id and other.value = f.value and other.ref = f.ref
      and other.item_id <> f.item_id
  ),
  reported as (
    select t.*, cf.key
    from taken t
    join app_private.collection_field cf on cf.id = t.field_id
    order by t.item_id, cf.key
    limit 50
  )
  select jsonb_agg(
    app_private.value_conflict(t.item_id, t.key, t.value, t.ref, t.holder_id)
    order by t.item_id, t.key
  )
  from reported t
$$;

comment on function app_private.unique_conflicts(uuid[], boolean) is 'The unique field values of the given items that another item holds, at most 50: per conflict the item, the field key, the value, whether it is a reference and the holder with its draft title.';


-- A row loses its last flag by deletion: the state check forbids a row with neither.
-- `p_claim_unique` off (reindex): when existing data already holds a value twice,
-- the oldest item claims it and the others stay unclaimed instead of failing the job.
create or replace function app_private.index_collection_items(
  p_ids uuid[],
  p_published boolean,
  p_claim_unique boolean default true
) returns void
language plpgsql volatile set jit = off as $$
begin
  with fresh as (
    select i.id as item_id, r.*
    from app_public.collection_item i
    cross join lateral app_private.collection_value_rows(
      i.collection_id,
      case when p_published then i.published_data when i.deleted_at is null then i.data end
    ) as r
    where i.id = any (p_ids)
  ),
  stale as (
    select v.ctid as row_ref, v.in_draft, v.in_published
    from app_private.collection_item_value v
    where v.item_id = any (p_ids)
      and case when p_published then v.in_published else v.in_draft end
      and not exists (
        select 1 from fresh f
        where f.item_id = v.item_id and f.field_id = v.field_id
          and (f.text_value, f.num_value, f.time_value, f.bool_value, f.ref_value)
            is not distinct from (v.text_value, v.num_value, v.time_value, v.bool_value, v.ref_value)
      )
  ),
  dropped as (
    delete from app_private.collection_item_value v
    using stale s
    where v.ctid = s.row_ref and not (case when p_published then s.in_draft else s.in_published end)
  ),
  unflagged as (
    update app_private.collection_item_value v
    set in_draft = v.in_draft and p_published,
        in_published = v.in_published and not p_published
    from stale s
    where v.ctid = s.row_ref and (case when p_published then s.in_draft else s.in_published end)
  ),
  claimed as (
    select f.*, f.uniq and (p_claim_unique or (
      f.item_id = first_value(f.item_id) over (partition by f.field_id, f.text_value, f.ref_value order by f.item_id)
      and not exists (
        select 1 from app_private.collection_item_value o
        where o.field_id = f.field_id and o.uniq and o.item_id <> f.item_id
          and (o.text_value = f.text_value or o.ref_value = f.ref_value)
      )
    )) as claims
    from fresh f
  )
  insert into app_private.collection_item_value as v
    (item_id, field_id, uniq, text_value, num_value, time_value, bool_value, ref_value, in_draft, in_published)
  select c.item_id, c.field_id, c.claims, c.text_value, c.num_value, c.time_value, c.bool_value, c.ref_value,
    not p_published, p_published
  from claimed c
  where not exists (
    select 1 from app_private.collection_item_value v
    where v.item_id = c.item_id and v.field_id = c.field_id
      and (v.text_value, v.num_value, v.time_value, v.bool_value, v.ref_value)
        is not distinct from (c.text_value, c.num_value, c.time_value, c.bool_value, c.ref_value)
      and v.uniq = c.claims
      and case when p_published then v.in_published else v.in_draft end
  )
  on conflict (item_id, field_id, text_value, num_value, time_value, bool_value, ref_value)
  do update set
    uniq = excluded.uniq,
    in_draft = v.in_draft or excluded.in_draft,
    in_published = v.in_published or excluded.in_published;
exception when unique_violation then
  raise exception 'A unique field value belongs to another item'
    using errcode = 'BL015', detail = coalesce(app_private.unique_conflicts(p_ids, p_published), '[]')::text;
end;
$$;

comment on function app_private.index_collection_items(uuid[], boolean, boolean) is 'Brings the value index of the given items in line with their draft data (or, with `p_published`, their live data), writing only the rows that changed. Raises BL015 with the conflicts as JSON detail when a unique field''s value belongs to another item, unless `p_claim_unique` is off.';


create or replace function app_private.next_order_keys(p_collection_id uuid, p_count integer) returns text[]
language sql stable as $$
  with recursive keys(n, key) as (
    select 1, app_private.order_key_after(
      (select max(order_index) from app_public.collection_item where collection_id = p_collection_id)
    )
    union all
    select n + 1, app_private.order_key_after(key) from keys where n < p_count
  )
  select coalesce(array_agg(key order by n) filter (where n <= p_count), '{}') from keys
$$;

comment on function app_private.next_order_keys(uuid, integer) is 'The order keys of `p_count` items placed after the last item of a sortable collection, in order.';


create or replace function app_private.append_order_keys(p_collection_id uuid, p_ids uuid[]) returns void
language sql volatile as $$
  update app_public.collection_item i
  set order_index = placed.key
  from unnest(p_ids, app_private.next_order_keys(p_collection_id, cardinality(p_ids))) as placed(id, key)
  where i.id = placed.id
$$;

comment on function app_private.append_order_keys(uuid, uuid[]) is 'Places the given items of a sortable collection after its last item, in array order.';


create or replace function app_private.public_collection_ids(p_publishable boolean) returns uuid[]
language sql stable parallel safe as $$
  select coalesce(array_agg(id), '{}')
  from app_public.collection
  where public_read and publishable = p_publishable
$$;

comment on function app_private.public_collection_ids(boolean) is 'The collections whose live items `content_read_published` may read, for the item select policy: publishable ones (live data in `published_data`) or the others (the draft is live).';

grant execute on function app_private.public_collection_ids(boolean) to ":DB_ROLE_USER";


create or replace function app_private.sync_collections(p_collections jsonb) returns integer
language plpgsql volatile as $$
declare
  v_retired integer;
  v_changed uuid[];
  v_trees uuid[];
begin
  update app_public.collection
  set retired_at = now()
  where retired_at is null and not (coalesce(p_collections, '{}') ? name);
  get diagnostics v_retired = row_count;

  with upserted as (
    insert into app_public.collection as c (name, title_field, publishable, public_read, sortable, spec)
    select entry.key, entry.value ->> 'titleField', (entry.value ->> 'publishable')::boolean,
      (entry.value ->> 'publicRead')::boolean, (entry.value ->> 'sortable')::boolean,
      entry.value - 'dataSchema' - 'parentField' - 'slugField' - 'deleteRules'
    from jsonb_each(coalesce(p_collections, '{}')) as entry
    on conflict (name) do update
      set title_field = excluded.title_field,
          publishable = excluded.publishable,
          public_read = excluded.public_read,
          sortable = excluded.sortable,
          spec = excluded.spec,
          retired_at = null
      where c.spec is distinct from excluded.spec or c.retired_at is not null
    returning c.id
  )
  select array_agg(id) into v_changed from upserted;

  with updated as (
    update app_public.collection c
    set data_schema = coalesce(entry.value -> 'dataSchema', '{}'),
        parent_field = entry.value ->> 'parentField',
        slug_field = entry.value ->> 'slugField',
        delete_rules = coalesce(entry.value -> 'deleteRules', '[]')
    from jsonb_each(coalesce(p_collections, '{}')) as entry
    where c.name = entry.key
      and (c.data_schema, c.parent_field, c.slug_field, c.delete_rules) is distinct from (
        coalesce(entry.value -> 'dataSchema', '{}'),
        entry.value ->> 'parentField',
        entry.value ->> 'slugField',
        coalesce(entry.value -> 'deleteRules', '[]')
      )
    returning c.id, (old.parent_field, old.slug_field) is distinct from (new.parent_field, new.slug_field) as tree_changed
  )
  select array_agg(id) filter (where tree_changed) into v_trees from updated;
  v_changed := array(select distinct unnest(coalesce(v_changed, '{}') || coalesce(v_trees, '{}')));

  update app_private.collection_field f
  set retired_at = now()
  from app_public.collection c
  where f.collection_id = c.id
    and c.id = any (v_changed)
    and f.retired_at is null
    and not exists (
      select 1 from jsonb_array_elements(c.spec -> 'values') as entry
      where entry ->> 'key' = f.key
        and entry ->> 'kind' = f.kind
        and (entry ->> 'multiple')::boolean = f.multiple
        and (entry ->> 'unique')::boolean = f.is_unique
        and array(select jsonb_array_elements_text(entry -> 'paths'))::jsonpath[]::text[] = f.paths::text[]
    );

  insert into app_private.collection_field (collection_id, key, kind, paths, multiple, is_unique)
  select c.id, entry ->> 'key', entry ->> 'kind',
    array(select jsonb_array_elements_text(entry -> 'paths'))::jsonpath[],
    (entry ->> 'multiple')::boolean, (entry ->> 'unique')::boolean
  from app_public.collection c
  cross join lateral jsonb_array_elements(c.spec -> 'values') as entry
  where c.id = any (v_changed)
    and not exists (
      select 1 from app_private.collection_field f
      where f.collection_id = c.id and f.key = entry ->> 'key' and f.retired_at is null
    );

  perform graphile_worker.add_job(
    'reindexSearch',
    json_build_object('collectionId', id),
    queue_name := 'reindex',
    job_key := 'reindex-search:collection:' || id,
    job_key_mode := 'replace'
  )
  from unnest(v_changed) as id;

  return v_retired + coalesce(cardinality(v_changed), 0);
end;
$$;

comment on function app_private.sync_collections(jsonb) is 'Upserts the synced collections with the JSON Schema of their item data, their parent and slug fields and delete rules, retires collections the app no longer defines, and replaces every indexed field whose definition changed with a new one. Queues a reindex for every collection whose index spec, parent field or slug field changed, which rebuilds its tree paths (a new data schema or delete rule alone needs none), and returns how many changed or retired.';


create or replace function app_private.reindex_collection_batch(p_collection_id uuid, p_after uuid, p_limit int) returns uuid
language plpgsql volatile set jit = off as $$
declare
  v_ids uuid[];
begin
  select array_agg(id order by id) into v_ids
  from (
    select id from app_public.collection_item
    where collection_id = p_collection_id and (p_after is null or id > p_after)
    order by id
    limit p_limit
  ) as batch;
  if v_ids is null then
    return null;
  end if;

  with fresh as (
    select source.id, source.collection_id, not c.publishable as draft_is_live, draft.vector as search_text,
      case
        when source.published_data is null then null
        when source.published_data = source.data then draft.vector
        else app_private.collection_search_vector(source.collection_id, source.published_data)
      end as published_search_text
    from app_public.collection_item source
    join app_public.collection c on c.id = source.collection_id
    cross join lateral (
      select app_private.collection_search_vector(source.collection_id, source.data) as vector
    ) as draft
    where source.id = any (v_ids)
  ),
  flagged as (
    update app_public.collection_item i
    set draft_is_live = fresh.draft_is_live
    from fresh
    where i.id = fresh.id and i.draft_is_live is distinct from fresh.draft_is_live
  )
  insert into app_private.collection_item_search (item_id, collection_id, search_text, published_search_text)
  select id, collection_id, search_text, published_search_text from fresh
  on conflict (item_id) do update
  set search_text = excluded.search_text,
      published_search_text = excluded.published_search_text
  where (collection_item_search.search_text, collection_item_search.published_search_text)
    is distinct from (excluded.search_text, excluded.published_search_text);

  perform app_private.index_collection_items(v_ids, false, false);
  perform app_private.index_collection_items(v_ids, true, false);

  if (select sortable from app_public.collection where id = p_collection_id) then
    perform app_private.append_order_keys(p_collection_id, array(
      select id from app_public.collection_item where id = any (v_ids) and order_index is null order by id
    ));
  end if;

  return v_ids[cardinality(v_ids)];
end;
$$;

comment on function app_private.reindex_collection_batch(uuid, uuid, int) is 'Recomputes search vectors, value rows and `draft_is_live` of the next `p_limit` items of a collection after `p_after`, writing only what changed, and places items of a sortable collection without an order key last. Returns the last id of the batch, or null once every item is done.';


create or replace function app_private.notify_collection_changed(p_collection_id uuid) returns void
language sql volatile as $$
  select pg_notify('collection:changed', json_build_object('event', 'changed', 'id', p_collection_id)::text);
$$;

comment on function app_private.notify_collection_changed(uuid) is 'Announces on `collection:changed` that what reads of the collection return changed.';


create or replace function app_private.finish_collection_reindex(p_collection_id uuid) returns void
language plpgsql volatile as $$
begin
  perform app_private.lock_collection_tree(p_collection_id);
  delete from app_private.collection_field where collection_id = p_collection_id and retired_at is not null;
  perform app_private.null_dangling_parents(p_collection_id);
  perform app_private.refresh_collection_paths(p_collection_id, null, false);
  perform app_private.refresh_collection_paths(p_collection_id, null, true);
  perform app_private.notify_collection_changed(p_collection_id);
end;
$$;

comment on function app_private.finish_collection_reindex(uuid) is 'Deletes the retired fields of a reindexed collection together with their values, makes items of a tree collection whose parent is gone roots, rebuilds its draft and live tree paths (clearing them when it is no tree), and announces the change on `collection:changed`, since a changed publish flow or visibility changes what live reads return.';
