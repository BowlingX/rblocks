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

comment on function app_private.collection_search_vector(uuid, jsonb) is 'Search vector of item data by its collection''s search spec.';


create or replace function app_private.tg__collection_item_search_insert() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.lock_index_spec(p_shared => true);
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
  perform app_private.lock_index_spec(p_shared => true);
  update app_private.collection_item_search
  set search_text = app_private.collection_search_vector(new.collection_id, new.data)
  where item_id = new.id;
  return null;
end;
$$;

comment on function app_private.tg__collection_item_search_update() is 'Recomputes an item''s draft search vector after its data changed.';


create or replace function app_private.value_rows(p_fields app_private.index_field[], p_data jsonb)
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
    from unnest(p_fields) as f
    cross join lateral unnest(f.paths) as p
    cross join lateral jsonb_path_query(p_data, p, '{}', true) as found(value)
    cross join lateral app_private.typed_index_value(f.kind, found.value) as typed
    where num_nonnulls(typed.text_value, typed.num_value, typed.time_value, typed.bool_value, typed.ref_value) > 0
  )
  select * from valued
  union all
  select f.id, f.is_unique, null, null, null, null, null
  from unnest(p_fields) as f
  where not f.multiple and not exists (select 1 from valued v where v.field_id = f.id)
$$;

comment on function app_private.value_rows(app_private.index_field[], jsonb) is 'Value-index rows of data: each fitting value of every field, plus an empty row for a single-valued field without one.';


create or replace function app_private.collection_fields(p_collection_id uuid) returns app_private.index_field[]
language sql stable as $$
  select array(select f from app_private.index_field f where f.collection_id = p_collection_id and f.retired_at is null)
$$;

comment on function app_private.collection_fields(uuid) is 'The active indexed fields of a collection.';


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

comment on function app_private.value_conflict(uuid, text, text, boolean, uuid) is 'One `BL015` detail entry: item, field key, wanted value, whether it is a reference, and the holder with its draft title.';


create or replace function app_private.unique_conflicts(p_ids uuid[], p_published boolean)
returns jsonb
language sql stable as $$
  with fresh as (
    select i.id as item_id, r.field_id, r.text_value, r.ref_value,
      coalesce(r.text_value, r.ref_value::text) as value, r.ref_value is not null as ref
    from app_public.collection_item i
    cross join lateral (select app_private.collection_fields(i.collection_id) as list offset 0) as f
    cross join lateral app_private.value_rows(
      f.list,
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
    join app_private.index_field cf on cf.id = t.field_id
    order by t.item_id, cf.key
    limit 50
  )
  select jsonb_agg(
    app_private.value_conflict(t.item_id, t.key, t.value, t.ref, t.holder_id)
    order by t.item_id, t.key
  )
  from reported t
$$;

comment on function app_private.unique_conflicts(uuid[], boolean) is 'Up to 50 unique values of the given items that another item holds, as `value_conflict` entries.';


-- A row loses its last flag by deletion: the state check forbids a row with neither.
-- Without `p_claim_unique` (reindex) the oldest item claims a duplicated value; a conflict with a
-- write still in flight raises, and the worker retries the batch.
create or replace function app_private.index_collection_items(
  p_ids uuid[],
  p_published boolean,
  p_claim_unique boolean default true
) returns void
language plpgsql volatile set jit = off as $$
begin
  perform app_private.lock_index_spec(p_shared => true);
  with fresh as (
    select i.id as item_id, r.*
    from app_public.collection_item i
    cross join lateral (select app_private.collection_fields(i.collection_id) as list offset 0) as f
    cross join lateral app_private.value_rows(
      f.list,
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
  -- One order across writers, so overlapping unique values end in BL015 rather than a deadlock.
  order by c.field_id, c.text_value, c.ref_value, c.item_id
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

comment on function app_private.index_collection_items(uuid[], boolean, boolean) is 'Syncs the value index of the given items with their draft or, with `p_published`, live data, writing only changed rows. Raises `BL015` with the conflicts as detail when another item holds a unique value, unless `p_claim_unique` is off.';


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

comment on function app_private.next_order_keys(uuid, integer) is '`p_count` order keys after the last item of a sortable collection.';


create or replace function app_private.place_collection_order_key(
  p_collection app_public.collection,
  p_data jsonb,
  p_key text default null,
  p_id uuid default null
) returns text
language plpgsql stable as $$
declare
  v_parent uuid := app_private.collection_parent_id(p_data, p_collection.parent_field);
  v_held boolean;
  v_next text;
begin
  if p_key is null then
    return (app_private.next_order_keys(p_collection.id, 1))[1];
  end if;
  select
    exists (
      select from app_public.collection_item i
      where i.collection_id = p_collection.id and i.order_index = p_key and i.id is distinct from p_id
        and app_private.collection_parent_id(i.data, p_collection.parent_field) is not distinct from v_parent
    ),
    (
      select min(i.order_index) from app_public.collection_item i
      where i.collection_id = p_collection.id and i.order_index > p_key
        and app_private.collection_parent_id(i.data, p_collection.parent_field) is not distinct from v_parent
    )
  into v_held, v_next;
  return case when v_held then app_private.order_key_between(p_key, v_next) else p_key end;
end;
$$;

comment on function app_private.place_collection_order_key(app_public.collection, jsonb, text, uuid) is 'The order key of item `p_id` with data `p_data` in a sortable collection: `p_key`, or the key right after a sibling holding it; after the last item for a null key. Callers hold the collection''s tree lock.';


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

comment on function app_private.public_collection_ids(boolean) is 'Public collections that are publishable or, with `p_publishable` off, not; for the item select policy.';

grant execute on function app_private.public_collection_ids(boolean) to ":DB_ROLE_USER";


create or replace function app_private.sync_index_fields(
  p_collection_id uuid,
  p_document_type text,
  p_values jsonb
) returns boolean
language plpgsql volatile as $$
declare
  v_retired integer;
  v_added integer;
begin
  update app_private.index_field f
  set retired_at = now()
  where f.retired_at is null
    and f.collection_id is not distinct from p_collection_id
    and f.document_type is not distinct from p_document_type
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_values, '[]')) as entry
      where entry ->> 'key' = f.key
        and entry ->> 'kind' = f.kind
        and (entry ->> 'multiple')::boolean = f.multiple
        and (entry ->> 'unique')::boolean = f.is_unique
        and array(select jsonb_array_elements_text(entry -> 'paths'))::jsonpath[]::text[] = f.paths::text[]
    );
  get diagnostics v_retired = row_count;

  insert into app_private.index_field (collection_id, document_type, key, kind, paths, multiple, is_unique)
  select p_collection_id, p_document_type, entry ->> 'key', entry ->> 'kind',
    array(select jsonb_array_elements_text(entry -> 'paths'))::jsonpath[],
    (entry ->> 'multiple')::boolean, (entry ->> 'unique')::boolean
  from jsonb_array_elements(coalesce(p_values, '[]')) as entry
  where not exists (
    select 1 from app_private.index_field f
    where f.retired_at is null
      and f.collection_id is not distinct from p_collection_id
      and f.document_type is not distinct from p_document_type
      and f.key = entry ->> 'key'
  );
  get diagnostics v_added = row_count;
  return v_retired + v_added > 0;
end;
$$;

comment on function app_private.sync_index_fields(uuid, text, jsonb) is 'Syncs the indexed fields of a collection or document type with spec `values`: retires fields whose definition changed or that are gone and adds new ones. Returns whether any changed.';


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

  perform app_private.sync_index_fields(c.id, null, c.spec -> 'values')
  from app_public.collection c
  where c.id = any (v_changed);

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

comment on function app_private.sync_collections(jsonb) is 'Upserts the synced collections, retires those the app no longer defines and replaces indexed fields whose definition changed. Queues a reindex for every collection whose index spec, parent or slug field changed. Returns how many changed or retired.';


create or replace function app_private.reindex_collection_batch(p_collection_id uuid, p_after uuid, p_limit int) returns uuid
language plpgsql volatile set jit = off as $$
declare
  v_sortable boolean := (select sortable from app_public.collection where id = p_collection_id);
  v_ids uuid[];
begin
  -- The tree lock first, as for writers, serializes the order key appends below; `nowait` keeps
  -- the batch out of deadlocks with writers that lock several items, and the worker retries it.
  if v_sortable then
    perform app_private.lock_collection_tree(p_collection_id);
  end if;
  select array_agg(id order by id) into v_ids
  from (
    select id from app_public.collection_item
    where collection_id = p_collection_id and (p_after is null or id > p_after)
    order by id
    limit p_limit
    for share nowait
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

  if v_sortable then
    perform app_private.append_order_keys(p_collection_id, array(
      select id from app_public.collection_item where id = any (v_ids) and order_index is null order by id
    ));
  end if;

  return v_ids[cardinality(v_ids)];
end;
$$;

comment on function app_private.reindex_collection_batch(uuid, uuid, int) is 'Recomputes search vectors, value rows and `draft_is_live` of the next `p_limit` items after `p_after`, and appends unordered items of a sortable collection. Returns the batch''s last id, or null when done.';


-- NOTIFY payloads must stay below 8,000 bytes; 100 ids take about 4 KB.
create or replace function app_private.notify_collection_changed(
  p_collection_id uuid,
  p_item_ids uuid[],
  p_event text default 'changed'
) returns void
language plpgsql volatile as $$
begin
  perform app_private.announce_cache_change(
    'collection:changed',
    p_event,
    p_collection_id,
    case when cardinality(p_item_ids) <= 100 then p_item_ids end
  );
end;
$$;

comment on function app_private.notify_collection_changed(uuid, uuid[], text) is 'Announces on `collection:changed` that reads of the collection changed: `changed` for live reads, `draft` for draft reads only, `reindex` after a reindex. `items` names the changed items, left out after a reindex or when more than 100 changed. Records all but draft changes for `cache_changes_since`.';


create or replace function app_private.finish_collection_reindex(p_collection_id uuid) returns void
language plpgsql volatile as $$
begin
  perform app_private.lock_collection_tree(p_collection_id);
  delete from app_private.index_field where collection_id = p_collection_id and retired_at is not null;
  perform app_private.null_dangling_parents(p_collection_id);
  perform app_private.refresh_collection_paths(p_collection_id, null, false);
  perform app_private.refresh_collection_paths(p_collection_id, null, true);
  perform app_private.notify_collection_changed(p_collection_id, null, 'reindex');
end;
$$;

comment on function app_private.finish_collection_reindex(uuid) is 'Finishes a reindex: deletes retired fields with their values, makes orphaned tree items roots, rebuilds draft and live tree paths, and announces a `reindex` on `collection:changed`.';
