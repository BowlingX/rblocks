create or replace function app_private.item_ref_targets(p_data jsonb)
returns table (kind app_public.reference_kind, target_id uuid)
language sql immutable as $$
  select t.kind, t.id::uuid
  from jsonb_path_query(
    p_data,
    'strict $.** ? (@."$asset" == true || @."$link" == true || @."$item" == true || @."type" == "asset")'
  ) m
  cross join lateral (
    select
      case
        when m ? '$link' then 'link'
        when m ? '$item' then 'item'
        else 'asset'
      end::app_public.reference_kind as kind,
      coalesce(m->>'id', m->'attrs'->>'id') as id
  ) t
  where pg_input_is_valid(t.id, 'uuid')
$$;

comment on function app_private.item_ref_targets(jsonb) is 'Targets of the `$asset`, `$link` and `$item` markers and richtext asset nodes in item data.';


-- The joins drop ids without a target row, so dangling content never fails a store.
create or replace function app_private.resolve_ref_targets(
  p_sources uuid[],
  p_kinds   app_public.reference_kind[],
  p_ids     uuid[]
) returns table (source_id uuid, kind app_public.reference_kind, asset_id uuid, document_id uuid, item_id uuid)
language sql stable as $$
  select distinct n.source_id, n.kind, a.id, d.id, i.id
  from unnest(p_sources, p_kinds, p_ids) n(source_id, kind, target_id)
  left join app_public.asset a on n.kind = 'asset' and a.id = n.target_id
  left join app_public.document d on n.kind in ('symbol', 'link') and d.id = n.target_id
  left join app_public.collection_item i on n.kind = 'item' and i.id = n.target_id
  where a.id is not null or d.id is not null or i.id is not null
$$;

comment on function app_private.resolve_ref_targets(uuid[], app_public.reference_kind[], uuid[]) is 'Existing targets of parallel source, kind and id arrays as `content_ref` target columns, once per source.';


create or replace function app_private.lock_ref_targets(
  p_kinds app_public.reference_kind[],
  p_ids   uuid[]
) returns void
language plpgsql volatile as $$
begin
  perform 1 from app_public.document d
  where d.id in (select n.id from unnest(p_kinds, p_ids) n(kind, id) where n.kind in ('symbol', 'link'))
  order by d.id
  for key share;
  perform 1 from app_public.collection_item i
  where i.id in (select n.id from unnest(p_kinds, p_ids) n(kind, id) where n.kind = 'item')
  order by i.id
  for key share;
end;
$$;

comment on function app_private.lock_ref_targets(app_public.reference_kind[], uuid[]) is 'Key-share locks the documents and items among parallel kind and id arrays, in id order. A purge of one then waits for the store that references it, so its cascade removes the new reference; a store that comes second no longer finds the target.';


create or replace function app_private.sync_item_refs(p_ids uuid[], p_live boolean default false) returns void
language plpgsql volatile set jit = off as $$
declare
  v_sources uuid[];
  v_kinds app_public.reference_kind[];
  v_targets uuid[];
begin
  select array_agg(i.id), array_agg(t.kind), array_agg(t.target_id)
  into v_sources, v_kinds, v_targets
  from app_public.collection_item i
  cross join lateral app_private.item_ref_targets(i.data) t
  where i.id = any (p_ids) and i.deleted_at is null;
  perform app_private.lock_ref_targets(v_kinds, v_targets);
  with next as (
    select r.* from app_private.resolve_ref_targets(v_sources, v_kinds, v_targets) r
  ),
  stale as (
    select r.id, r.in_published
    from app_public.content_ref r
    where r.source_item_id = any (p_ids) and r.in_draft
      and not exists (
        select 1 from next n
        where n.source_id = r.source_item_id and n.kind = r.kind
          and (n.asset_id, n.document_id, n.item_id) is not distinct from (r.asset_id, r.document_id, r.item_id)
      )
  ),
  gone as (
    delete from app_public.content_ref r
    using stale s where r.id = s.id and (p_live or not s.in_published)
  ),
  kept as (
    update app_public.content_ref r
    set in_draft = false
    from stale s where r.id = s.id and s.in_published and not p_live
  )
  insert into app_public.content_ref (source_item_id, kind, asset_id, document_id, item_id, in_draft, in_published)
  select n.source_id, n.kind, n.asset_id, n.document_id, n.item_id, true, p_live
  from next n
  on conflict on constraint content_ref_unique
    do update set in_draft = true, in_published = app_public.content_ref.in_published or excluded.in_published
    where not app_public.content_ref.in_draft or excluded.in_published > app_public.content_ref.in_published;
end;
$$;

comment on function app_private.sync_item_refs(uuid[], boolean) is 'Syncs the draft references of the given items with their draft data, writing only the difference; with `p_live` they are live too. Deleted drafts hold none.';


create or replace function app_private.set_item_refs_live(p_ids uuid[], p_live boolean) returns void
language sql volatile as $$
  delete from app_public.content_ref
  where source_item_id = any (p_ids) and not in_draft;

  update app_public.content_ref
  set in_published = p_live
  where source_item_id = any (p_ids) and in_published <> p_live;
$$;

comment on function app_private.set_item_refs_live(uuid[], boolean) is 'Makes the live references of the given items equal to their draft references, or with `p_live` off drops them.';


create or replace function app_public.collection_item_usages(p_item_ids uuid[])
returns setof app_public.content_ref
language sql stable security definer set search_path = pg_catalog, public as $$
  with target as materialized (
    select unnest(app_private.collection_delete_ids(p_item_ids)) as id
  )
  select ref.*
  from app_public.content_ref ref
  left join app_public.document_variant v on v.id = ref.variant_id
  left join app_public.document doc on doc.id = v.document_id
  left join app_public.collection_item src on src.id = ref.source_item_id
  where ref.item_id in (select t.id from target t)
    and app_private.require_permission('content_read')
    and (
      (doc.id is not null and doc.deleted_at is null)
      or (src.id is not null and src.deleted_at is null
        and not exists (select 1 from target t where t.id = src.id))
    )
  order by ref.variant_id, ref.source_item_id, ref.id
$$;

comment on function app_public.collection_item_usages(uuid[]) is 'References from documents and other items to the given items and to the items a delete would trash with them, ordered by referencing variant or item. Skips references among these items and from trashed documents or deleted items. Requires `content_read`.';

grant execute on function app_public.collection_item_usages(uuid[]) to ":DB_ROLE_USER";


create or replace function app_private.expand_jsonpath(p_path jsonb) returns jsonpath
language sql immutable parallel safe as $$
  select case when count(*) between 1 and 8 and bool_and(jsonb_typeof(segment.value) = 'string') then
    ('lax $' || string_agg('.' || segment.value::text || '[*]', '' order by segment.position) || ' ? (@."$item" == true)')::jsonpath
  end
  from jsonb_array_elements(case when jsonb_typeof(p_path) = 'array' then p_path else '[]' end)
    with ordinality as segment(value, position)
$$;

comment on function app_private.expand_jsonpath(jsonb) is 'The jsonpath reaching the item references along `p_path`, 1 to 8 field names through objects, lists and union branches such as `["sections", "author"]`; null for anything else.';

grant execute on function app_private.expand_jsonpath(jsonb) to ":DB_ROLE_USER";


-- Marker ids pass an offset 0 subquery so they compare as leakproof values and hit the primary
-- key under RLS (500 posts at 100k items: 10 s -> 15 ms). Unrolled levels keep the body inlinable.
-- 100k posts, 50-item page (jit off): one hop 3.3 ms, two hops 3.9 ms.
create or replace function app_public.collection_item_referenced_items(
  p_item app_public.collection_item,
  p_expand jsonb,
  p_published boolean default false
) returns setof app_public.collection_item
language sql stable rows 8 as $$
  with entry1 as (
    select e.value as entry, e.position::integer as position, app_private.expand_jsonpath(e.value -> 'path') as jp
    from jsonb_array_elements(case when jsonb_typeof(p_expand) = 'array' then p_expand else '[]' end)
      with ordinality as e(value, position)
    where e.position <= 16
  ),
  entry2 as (
    select p.position as parent, e.value as entry, e.position::integer as position, app_private.expand_jsonpath(e.value -> 'path') as jp
    from entry1 p
    cross join lateral jsonb_array_elements(case when jsonb_typeof(p.entry -> 'expand') = 'array' then p.entry -> 'expand' else '[]' end)
      with ordinality as e(value, position)
    where e.position <= 16
  ),
  entry3 as (
    select p.parent as grandparent, p.position as parent, e.value as entry, e.position::integer as position,
      app_private.expand_jsonpath(e.value -> 'path') as jp
    from entry2 p
    cross join lateral jsonb_array_elements(case when jsonb_typeof(p.entry -> 'expand') = 'array' then p.entry -> 'expand' else '[]' end)
      with ordinality as e(value, position)
    where e.position <= 16
  ),
  level1 as (
    select t as item, p.position as e1, p.entry -> 'fields' as fields, array[p.position, m.position] as ord
    from entry1 p
    cross join lateral jsonb_path_query(
      case
        when p_published then app_public.collection_item_live_data(p_item)
        when (select app_private.require_permission('content_read')) then p_item.data
      end,
      p.jp
    ) with ordinality as m(marker, position)
    cross join lateral (
      select
        case when pg_input_is_valid(m.marker ->> 'id', 'uuid') then (m.marker ->> 'id')::uuid end as id,
        m.marker ->> 'collection' as collection
      offset 0
    ) r
    join app_public.collection_item t on t.id = r.id
    join app_public.collection c on c.id = t.collection_id and c.name = r.collection
    where m.position <= 500
      and case when p_published
        then app_public.collection_item_live_data(t) is not null
        else t.deleted_at is null
      end
    order by ord
    limit 500
  ),
  level2 as (
    select t as item, s.e1, p.position as e2, p.entry -> 'fields' as fields, s.ord || array[p.position, m.position] as ord
    from level1 s
    join entry2 p on p.parent = s.e1
    cross join lateral jsonb_path_query(
      case when p_published then app_public.collection_item_live_data(s.item) else (s.item).data end,
      p.jp
    ) with ordinality as m(marker, position)
    cross join lateral (
      select
        case when pg_input_is_valid(m.marker ->> 'id', 'uuid') then (m.marker ->> 'id')::uuid end as id,
        m.marker ->> 'collection' as collection
      offset 0
    ) r
    join app_public.collection_item t on t.id = r.id
    join app_public.collection c on c.id = t.collection_id and c.name = r.collection
    where m.position <= 500
      and case when p_published
        then app_public.collection_item_live_data(t) is not null
        else t.deleted_at is null
      end
    order by ord
    limit 500
  ),
  level3 as (
    select t as item, p.entry -> 'fields' as fields, s.ord || array[p.position, m.position] as ord
    from level2 s
    join entry3 p on p.grandparent = s.e1 and p.parent = s.e2
    cross join lateral jsonb_path_query(
      case when p_published then app_public.collection_item_live_data(s.item) else (s.item).data end,
      p.jp
    ) with ordinality as m(marker, position)
    cross join lateral (
      select
        case when pg_input_is_valid(m.marker ->> 'id', 'uuid') then (m.marker ->> 'id')::uuid end as id,
        m.marker ->> 'collection' as collection
      offset 0
    ) r
    join app_public.collection_item t on t.id = r.id
    join app_public.collection c on c.id = t.collection_id and c.name = r.collection
    where m.position <= 500
      and case when p_published
        then app_public.collection_item_live_data(t) is not null
        else t.deleted_at is null
      end
    order by ord
    limit 500
  ),
  reached as (
    select item, ord, fields from level1
    union all select item, ord, fields from level2
    union all select item, ord, fields from level3
  ),
  firsts as (
    select distinct on ((r.item).id) r.item, r.ord
    from reached r
    order by (r.item).id, cardinality(r.ord), r.ord
  ),
  projected as (
    select (r.item).id as id,
      case when bool_or(jsonb_typeof(r.fields) is distinct from 'array') then null
        else coalesce(array_agg(distinct f.field) filter (where f.field is not null), '{}')
      end as fields
    from reached r
    left join lateral jsonb_array_elements_text(case when jsonb_typeof(r.fields) = 'array' then r.fields end) as f(field) on true
    group by (r.item).id
  )
  select shown.*
  from firsts f
  join projected p on p.id = (f.item).id
  cross join lateral jsonb_populate_record(f.item, case when p.fields is null then '{}'::jsonb else jsonb_build_object(
    'data', app_private.pick_keys((f.item).data, p.fields),
    'published_data', app_private.pick_keys((f.item).published_data, p.fields)
  ) end) as shown
  order by cardinality(f.ord), f.ord
$$;

comment on function app_public.collection_item_referenced_items(app_public.collection_item, jsonb, boolean) is E'@behavior +typeField:resource:list -typeField:resource:connection -listPageArgs\nItems the references along `pExpand` point at. `pExpand` lists entries `{ path, fields, expand }`: `path` holds 1 to 8 field names leading to item references through objects, lists and union branches (e.g. `["sections", "author"]`), `fields` the top-level fields to read from the items reached (null for all), `expand` the entries continuing from those items, three levels and 16 entries per level at most. Each item comes once, first level in entry and list order, deeper levels after, with the top-level fields of every entry that reached it, all of them when one entry names none; each level and entry reads at most 500. With `pPublished` live data to live items, otherwise draft to non-deleted items (needs `content_read`). Unreadable items are left out with everything below them.';

grant execute on function app_public.collection_item_referenced_items(app_public.collection_item, jsonb, boolean) to ":DB_ROLE_USER";


-- Path ids pass an offset 0 subquery like the markers above, decoded inline since
-- `collection_path_ids` blocks inlining (4.3 ms). 500 items four deep: 3.3 ms; `parent.parent.parent` 6.8 ms.
create or replace function app_public.collection_item_ancestors(
  p_item app_public.collection_item,
  p_published boolean default false
) returns setof app_public.collection_item
language sql stable rows 4 as $$
  select t.*
  from (
    select replace(l.label, '_', '-')::uuid as id, l.position
    from unnest(string_to_array(case
      when p_published and not p_item.draft_is_live then p_item.published_path
      else p_item.path
    end::text, '.')) with ordinality as l(label, position)
    offset 0
  ) a
  join app_public.collection_item t on t.id = a.id
  where t.id <> p_item.id and (p_published or (select app_private.require_permission('content_read')))
  order by a.position
$$;

comment on function app_public.collection_item_ancestors(app_public.collection_item, boolean) is E'@behavior +typeField:resource:list -typeField:resource:connection -listPageArgs\nAncestors in the draft tree (needs `content_read`) or with `pPublished` the live one, root first. Empty for roots and outside trees; unreadable items are left out.';

grant execute on function app_public.collection_item_ancestors(app_public.collection_item, boolean) to ":DB_ROLE_USER";


create or replace function app_private.collection_referrers_page_sql(
  p_collection app_public.collection,
  p_live boolean,
  p_field app_private.index_field,
  p_reference text,
  p_sort text,
  p_desc boolean,
  p_first integer
) returns text
language plpgsql stable as $$
declare
  v_value record := app_private.value_sql('app_private.collection_item_value', 'item_id = i.id', p_field, p_live, 'f' || p_field.id, format('%I.ref_value %s', 'f' || p_field.id, p_reference));
begin
  return app_private.collection_sort_sql(
    p_collection, p_live,
    coalesce(v_value.o_join, '') || app_private.collection_items_from(p_collection, p_live, null, null)
      || coalesce(' and ' || v_value.o_condition, ''),
    coalesce(p_sort, app_private.collection_default_sort(p_collection)), coalesce(p_desc, false),
    null, least(greatest(coalesce(p_first, 10), 1), 50), 0, null);
end;
$$;

comment on function app_private.collection_referrers_page_sql(app_public.collection, boolean, app_private.index_field, text, text, boolean, integer) is 'SQL for one page of `p_collection` items whose reference field `p_field` matches the comparison `p_reference` (e.g. `= t.target`), sorted like `collection_items`; `p_first` up to 50, default 10.';


-- One statement per read for all targets. Subtrees up to 200 items drive the value index with
-- their ids; larger ones walk the sort order and test membership.
-- 100k posts, 50 categories, four reads (two subtrees): 38 ms (100-item subtrees), 83 ms (1k); per-call 143/537 ms.
create or replace function app_private.collection_referrer_ids(
  p_collection text,
  p_field text,
  p_within boolean,
  p_targets uuid[],
  p_published boolean,
  p_sort text,
  p_desc boolean,
  p_first integer
) returns table (target_id uuid, item_id uuid)
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_collection app_public.collection := app_private.readable_collection(p_collection, p_published);
  v_live boolean := p_published and v_collection.publishable;
  v_field app_private.index_field := app_private.indexed_field(v_collection.id, p_field);
  v_page text := 'select t.target, page.id, page.k from unnest(%s::uuid[]) t(target)
    cross join lateral (select p.id, row_number() over () as k from (%s) p) page';
  v_target app_public.collection;
  v_range text;
  v_small uuid[] := p_targets;
  v_large uuid[];
  v_probe text := '= t.target';
begin
  if v_field.kind <> 'uuid' then
    raise exception 'Field % holds no references', p_field using errcode = 'BL013';
  end if;
  if coalesce(cardinality(p_targets), 0) = 0 then
    return;
  end if;
  if p_within then
    select c.* into v_target
    from app_public.collection_item i
    join app_public.collection c on c.id = i.collection_id
    where i.id = p_targets[1];
    if v_target.id is null then
      return;
    end if;
    perform app_private.readable_tree(v_target.id, p_published);
    v_range := format(
      'select a.id from app_public.collection_item anchor join app_public.collection_item a on %s where anchor.id = t.target',
      app_private.collection_range_sql('a', p_published and v_target.publishable, 'anchor.collection_id',
        format('anchor.%I', app_private.collection_sort_path_column(p_published and v_target.publishable))));
    execute format(
      'select array_agg(t.target) filter (where s.size <= 200), array_agg(t.target) filter (where s.size > 200)
       from unnest($1::uuid[]) t(target) cross join lateral (select count(*) as size from (%s limit 201) x) s',
      v_range)
      into v_small, v_large using p_targets;
    v_probe := format('= any (array(%s))', v_range);
  end if;
  return query execute format(
    'select r.target, r.id from (%s) r order by array_position($3, r.target), r.k',
    array_to_string(array_remove(array[
      case when v_small is not null then format(v_page, '$1',
        app_private.collection_referrers_page_sql(v_collection, v_live, v_field, v_probe, p_sort, p_desc, p_first)) end,
      case when v_large is not null then format(v_page, '$2',
        app_private.collection_referrers_page_sql(v_collection, v_live, v_field, format('in (%s)', v_range), p_sort, p_desc, p_first)) end
    ], null), ' union all '))
    using v_small, v_large, p_targets;
end;
$$;

comment on function app_private.collection_referrer_ids(text, text, boolean, uuid[], boolean, text, boolean, integer) is 'Per target, ids of `p_collection` items whose indexed reference field `p_field` points at it or, with `p_within`, into its subtree; sorted like `collection_items`, at most `p_first` (up to 50). Raises on unreadable collections, unindexed fields or `p_within` targets outside a tree.';

grant execute on function app_private.collection_referrer_ids(text, text, boolean, uuid[], boolean, text, boolean, integer) to ":DB_ROLE_USER";


create or replace function app_public.publish_reference_warnings(
  p_publish_id uuid,
  p_op_ids uuid[] default null,
  p_exclude_op_ids uuid[] default null
) returns setof app_public.content_ref
language sql stable security definer set search_path = pg_catalog, public as $$
  with selected as (
    select po.tree, po.operation, po.target_id, po.document_ref
    from app_public.publish_operation po
    where po.publish_id = p_publish_id and po.status = 'pending'
      and app_private.publish_op_selected(po.id, p_op_ids, p_exclude_op_ids)
      and app_private.require_permission('publish_read')
  ),
  made_live as (
    select ref.*
    from selected s
    join app_public.content_ref ref
      on s.operation = 'publish_content' and ref.in_draft and ref.kind in ('item', 'link', 'symbol')
      and (ref.variant_id = s.target_id or ref.source_item_id = s.target_id)
  ),
  item_ops as (
    select target_id, bool_or(operation <> 'publish_content') as offline
    from selected
    where tree = 'collection' and operation in ('publish_content', 'unpublish', 'delete')
    group by target_id
  ),
  documents as (
    select d.document_id,
      not exists (
        select 1 from selected t where t.operation = 'delete' and t.document_ref = d.document_id
      )
      and exists (
        select 1 from app_public.document_variant v
        where v.document_id = d.document_id
          and (
            exists (select 1 from selected t where t.operation = 'publish_content' and t.target_id = v.id)
            or (v.published_data is not null
              and not exists (select 1 from selected t where t.operation = 'unpublish' and t.target_id = v.id))
          )
      ) as live,
      exists (select 1 from app_public.published_tree pt where pt.document_id = d.document_id)
      or exists (
        select 1 from selected t
        where t.tree = 'document' and t.operation = 'add' and t.document_ref = d.document_id
      ) as reachable
    from (select distinct document_id from made_live where kind in ('link', 'symbol')) d
  )
  select r.*
  from (
    select ref.*
    from made_live ref
    join app_public.collection_item target on target.id = ref.item_id
    left join item_ops o on o.target_id = target.id
    where coalesce(o.offline, app_public.collection_item_live_data(target) is null)
    union all
    select ref.*
    from made_live ref
    join documents d on d.document_id = ref.document_id
    where not (d.live and (ref.kind = 'symbol' or d.reachable))
  ) r
  order by r.variant_id, r.source_item_id, r.id
$$;

comment on function app_public.publish_reference_warnings(uuid, uuid[], uuid[]) is 'References from content the publish makes live to content not live after it: collection items, unpublished or unreachable linked pages, and symbols without published content. Takes the selection of `submitPublish`. Requires `publish_read`.';

grant execute on function app_public.publish_reference_warnings(uuid, uuid[], uuid[]) to ":DB_ROLE_USER";


create or replace function app_public.collections_publishing_assets(p_asset_ids uuid[])
returns setof app_public.collection
language sql stable as $$
  select c.*
  from app_public.collection c
  where exists (
    select 1
    from app_public.collection_item i
    join app_public.content_ref r on r.source_item_id = i.id
    where i.collection_id = c.id and r.in_published and r.asset_id = any (p_asset_ids)
  )
$$;

comment on function app_public.collections_publishing_assets(uuid[]) is 'Collections whose live items place any of the given assets, for cache invalidation.';
