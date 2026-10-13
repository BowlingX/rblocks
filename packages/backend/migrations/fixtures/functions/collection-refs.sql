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

comment on function app_private.item_ref_targets(jsonb) is 'The assets, linked documents and collection items an item''s data references: `$asset`, `$link` and `$item` markers and richtext asset nodes.';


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

comment on function app_private.resolve_ref_targets(uuid[], app_public.reference_kind[], uuid[]) is 'The existing targets among parallel source, kind and id arrays, as `content_ref` target columns, each once per source.';


create or replace function app_private.sync_item_refs(p_ids uuid[], p_live boolean default false) returns void
language sql volatile set jit = off as $$
  with targets as (
    select array_agg(i.id) as sources, array_agg(t.kind) as kinds, array_agg(t.target_id) as ids
    from app_public.collection_item i
    cross join lateral app_private.item_ref_targets(i.data) t
    where i.id = any (p_ids) and i.deleted_at is null
  ),
  next as (
    select r.*
    from targets, app_private.resolve_ref_targets(targets.sources, targets.kinds, targets.ids) r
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
$$;

comment on function app_private.sync_item_refs(uuid[], boolean) is 'Replaces the draft references of the given items with those their draft data holds, writing only the difference; with `p_live` the references are live as well. A deleted draft holds none. Targets that do not exist are left out.';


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

comment on function app_public.collection_item_usages(uuid[]) is 'The references to the given collection items, and to the items deleting them moves to the trash with them in their trees, from documents and other items, ordered by referencing variant or item. References among these items, from documents in the trash and from deleted items are skipped. Requires `content_read`.';

grant execute on function app_public.collection_item_usages(uuid[]) to ":DB_ROLE_USER";


-- Marker ids come out of an offset 0 subquery: compared as plain values they are
-- leakproof, so lookups use the primary key under row level security (500 posts at
-- 100k items: 15 ms against 10 s). Levels are unrolled, not `with recursive`, so the
-- body stays inlinable; at 1M items one path takes 4.7 ms, five paths three deep 11.7 ms.
create or replace function app_public.collection_item_referenced_items(
  p_item app_public.collection_item,
  p_fields text[],
  p_published boolean default false
) returns setof app_public.collection_item
language sql stable rows 8 as $$
  with path as (
    select p.path, p.position, s.segments[cardinality(s.segments)] as field,
      array_to_string(s.segments[:cardinality(s.segments) - 1], '.') as parent,
      cardinality(s.segments) as depth
    from unnest(p_fields[:16]) with ordinality as p(path, position)
    cross join lateral (select string_to_array(p.path, '.') as segments) s
    where cardinality(s.segments) <= 3
  ),
  level1 as (
    select t as item, p.path, array[p.position, m.position] as ord
    from path p
    cross join lateral jsonb_path_query(
      case
        when p_published then app_public.collection_item_live_data(p_item)
        when (select app_private.require_permission('content_read')) then p_item.data
      end -> p.field,
      'lax $[*] ? (@."$item" == true)'
    ) with ordinality as m(marker, position)
    cross join lateral (
      select
        case when pg_input_is_valid(m.marker ->> 'id', 'uuid') then (m.marker ->> 'id')::uuid end as id,
        m.marker ->> 'collection' as collection
      offset 0
    ) r
    join app_public.collection_item t on t.id = r.id
    join app_public.collection c on c.id = t.collection_id and c.name = r.collection
    where p.depth = 1 and m.position <= 500
      and case when p_published
        then app_public.collection_item_live_data(t) is not null
        else t.deleted_at is null
      end
    order by ord
    limit 500
  ),
  level2 as (
    select t as item, p.path, s.ord || array[p.position, m.position] as ord
    from level1 s
    join path p on p.depth = 2 and p.parent = s.path
    cross join lateral jsonb_path_query(
      case when p_published then app_public.collection_item_live_data(s.item) else (s.item).data end -> p.field,
      'lax $[*] ? (@."$item" == true)'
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
    select t as item, s.ord || array[p.position, m.position] as ord
    from level2 s
    join path p on p.depth = 3 and p.parent = s.path
    cross join lateral jsonb_path_query(
      case when p_published then app_public.collection_item_live_data(s.item) else (s.item).data end -> p.field,
      'lax $[*] ? (@."$item" == true)'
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
  )
  select (x.item).*
  from (
    select u.item, u.ord,
      row_number() over (partition by (u.item).id order by cardinality(u.ord), u.ord) as seen
    from (
      select item, ord from level1
      union all select item, ord from level2
      union all select item, ord from level3
    ) u
  ) x
  where x.seen = 1
  order by cardinality(x.ord), x.ord
$$;

comment on function app_public.collection_item_referenced_items(app_public.collection_item, text[], boolean) is E'@behavior +typeField:resource:list -typeField:resource:connection -listPageArgs\nThe items the references in `pFields` point at: top-level reference fields, or dot paths of up to three of them such as `category.parent`, which expand only below their listed parent path (at most 16 paths). Each item comes once, those of the first level in field and list order, deeper ones after them; each level and each field reads at most 500. Reads go from the live data to live items with `pPublished`, otherwise from the draft to items that are not deleted (needs `content_read`). Items the session may not read are left out, with the items below them.';

grant execute on function app_public.collection_item_referenced_items(app_public.collection_item, text[], boolean) to ":DB_ROLE_USER";


-- Ids come from the stored path through an offset 0 subquery, like the markers above,
-- decoded inline since `collection_path_ids` is not inlinable (4.3 ms): the ancestors of
-- 500 items four levels deep take 3.3 ms, `parent.parent.parent` 6.8 ms.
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

comment on function app_public.collection_item_ancestors(app_public.collection_item, boolean) is E'@behavior +typeField:resource:list -typeField:resource:connection -listPageArgs\nThe items above this one in its tree, root first: in the draft tree (needs `content_read`), or with `pPublished` in the live one. Empty for roots and outside trees; items the session may not read are left out.';

grant execute on function app_public.collection_item_ancestors(app_public.collection_item, boolean) to ":DB_ROLE_USER";


create or replace function app_private.collection_referrers_page_sql(
  p_collection app_public.collection,
  p_live boolean,
  p_field app_private.collection_field,
  p_reference text,
  p_sort text,
  p_desc boolean,
  p_first integer
) returns text
language plpgsql stable as $$
declare
  v_value record := app_private.collection_value_sql(p_field, p_live, format('%I.ref_value %s', 'f' || p_field.id, p_reference));
begin
  return app_private.collection_sort_sql(
    p_collection, p_live,
    coalesce(v_value.o_join, '') || app_private.collection_items_from(p_collection, p_live, null, null)
      || coalesce(' and ' || v_value.o_condition, ''),
    coalesce(p_sort, app_private.collection_default_sort(p_collection)), coalesce(p_desc, false),
    null, least(greatest(coalesce(p_first, 10), 1), 50), null);
end;
$$;

comment on function app_private.collection_referrers_page_sql(app_public.collection, boolean, app_private.collection_field, text, text, boolean, integer) is 'SQL for one page of the items of `p_collection` whose reference field `p_field` matches `p_reference`, a comparison of its value row such as `= t.target`, ordered by `p_sort` like `collection_items` and at most `p_first` (up to 50, 10 by default); live items with `p_live`.';


-- One statement per read for every target. Subtree reads take the cheaper of two
-- plans per target: up to 200 items in the subtree, its ids drive the value index;
-- larger ones walk the sort order and test membership. At 100k posts, 50 categories
-- with four reads (two of them subtrees) take 38 ms with 100-item subtrees and 83 ms
-- with 1k-item ones; one call per category and read took 143 and 537 ms.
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
  v_field app_private.collection_field := app_private.indexed_field(v_collection.id, p_field);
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

comment on function app_private.collection_referrer_ids(text, text, boolean, uuid[], boolean, text, boolean, integer) is 'Per target, the ids of the items of `p_collection` whose indexed reference field `p_field` points at it, or with `p_within` at it or an item below it in its tree, ordered by `p_sort` like `collection_items` and at most `p_first` (up to 50), draft or live with `p_published`. Raises when the session may not read either collection, the field is not indexed or holds no references, or the targets form no tree for `p_within`.';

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

comment on function app_public.publish_reference_warnings(uuid, uuid[], uuid[]) is 'References from content the publish would make live to content that will not be live after it: collection items without a live state it does not publish or that it takes offline, linked pages that are not published or not in the published tree, and embedded symbols without published content. Takes the selection `submitPublish` takes. Requires `publish_read`.';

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

comment on function app_public.collections_publishing_assets(uuid[]) is 'The collections whose live items place any of the given assets, for invalidating cached reads when an asset changes.';
