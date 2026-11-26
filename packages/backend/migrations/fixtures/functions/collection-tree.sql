create or replace function app_private.marker_id(p_marker jsonb) returns uuid
language sql immutable as $$
  select (case when pg_input_is_valid(p_marker ->> 'id', 'uuid') then p_marker ->> 'id' end)::uuid
$$;

comment on function app_private.marker_id(jsonb) is 'The id a reference marker points at; null for anything else.';


create or replace function app_private.collection_parent_id(p_data jsonb, p_field text) returns uuid
language sql immutable as $$
  select app_private.marker_id(p_data -> p_field)
$$;

comment on function app_private.collection_parent_id(jsonb, text) is 'The id the parent reference `p_field` points at; null without one.';


create or replace function app_private.collection_parent_ref(p_collection text, p_id uuid) returns jsonb
language sql immutable as $$
  select case
    when p_id is null then 'null'::jsonb
    else jsonb_build_object('$item', true, 'collection', p_collection, 'id', p_id)
  end
$$;

comment on function app_private.collection_parent_ref(text, uuid) is 'The parent field value pointing at item `p_id` of collection `p_collection`; JSON null for a null id.';


create or replace function app_private.lock_collection_tree(p_collection_id uuid) returns void
language sql volatile as $$
  select pg_advisory_xact_lock(hashtext('app_private.collection_tree'), hashtext(p_collection_id::text))
$$;

comment on function app_private.lock_collection_tree(uuid) is 'Transaction lock serializing tree path writes, sortable placements and upserts of a collection. Take it before the item lock.';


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

comment on function app_private.assert_collection_parents(uuid, uuid[]) is 'Raises `BL017` when an item names itself or a missing, deleted or foreign item as parent; the detail holds the field, the reason (`self` or `missing`) and the ids.';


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

comment on function app_private.assert_collection_acyclic(uuid, uuid) is 'Raises `BL017` when an item''s parents lead back to it or exceed 64 levels.';


create or replace function app_private.collection_delete_ids(p_ids uuid[]) returns uuid[]
language sql stable as $$
  with recursive sub (id, field_id) as (
    select i.id, f.id
    from app_public.collection_item i
    join app_public.collection c on c.id = i.collection_id
    left join app_private.index_field f
      on f.collection_id = c.id and f.key = c.parent_field and f.retired_at is null
      and not c.delete_rules @> jsonb_build_array(jsonb_build_object('field', c.parent_field))
    where i.id = any (p_ids)
    union
    select v.item_id, s.field_id
    from sub s
    join app_private.collection_item_value v on v.field_id = s.field_id and v.ref_value = s.id and v.in_draft
    join app_public.collection_item i on i.id = v.item_id and i.deleted_at is null
  )
  select array_agg(distinct id) from sub
$$;

comment on function app_private.collection_delete_ids(uuid[]) is 'The given items plus, unless the parent field removes its references on delete, their non-deleted descendants.';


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

comment on function app_private.null_dangling_parents(uuid) is 'Makes items whose parent is missing or deleted roots, without queueing publish operations.';


-- Fixed-length, order-preserving base64 ids break order key ties. Every character sorts above
-- `/` and `.` under collate "C", so a key prefixing its sibling's (`a0`, `a0V`) lists its subtree first.
create or replace function app_private.collection_sort_segment(p_id uuid, p_order_key text, p_sortable boolean)
returns text
language sql immutable as $$
  select case when p_sortable then coalesce(p_order_key, '') || '.' else '' end
    || translate(
      rtrim(encode(uuid_send(p_id), 'base64'), '='),
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',
      '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz~'
    )
$$;

comment on function app_private.collection_sort_segment(uuid, text, boolean) is 'An item''s `sort_path` level: its order key in sortable collections, then its id in 22 order-preserving characters.';


-- Levels past 64 or sort paths past 2400 bytes restart as roots to stay under btree entry limits.
-- The walk runs apart from the slug claims, whose plans would follow its recursive row estimate,
-- and without merge joins, which sort every node per level. Full rebuilds filter by collection
-- only: on unanalyzed tables the affected-id join planned a nested loop (250 s). 100k items: 2 s.
create or replace function app_private.collection_paths(p_collection_id uuid, p_ids uuid[], p_live boolean)
returns table (id uuid, path ltree, sort_path text, slug_path text, cut boolean, taken_slug text, holder_id uuid)
language plpgsql stable set jit = off set enable_mergejoin = off as $$
declare
  v_collection app_public.collection;
  v_field_id integer;
  v_prefix text := case when p_live then 'published_' else '' end;
  v_data text := case when p_live then 'i.published_data' else 'i.data' end;
  v_walk text;
  v_affected uuid[];
  v_nodes integer;
  v_ids uuid[];
  v_paths ltree[];
  v_sorts text[];
  v_slugs text[];
  v_cuts boolean[];
  v_held text[];
begin
  select * into v_collection from app_public.collection c where c.id = p_collection_id;
  select f.id into v_field_id from app_private.index_field f
  where f.collection_id = p_collection_id and f.key = v_collection.parent_field and f.retired_at is null;
  v_walk := format($sql$
    with recursive
    affected (id) as (%1$s),
    node as materialized (
      select i.id, app_private.collection_parent_id(%2$s, $4) as parent_id,
        replace(i.id::text, '-', '_') as label,
        app_private.collection_sort_segment(i.id, i.%3$sorder_index, $5) as segment,
        %6$s as slug,
        i.%3$sslug_path as held_slug
      from app_public.collection_item i
      where %7$s and i.collection_id = $3 and %4$s
    ),
    top as (
      select n.id, n.label, n.segment, n.slug,
        case
          when n.parent_id is null then 'root'
          when p.id is null or p.%3$spath is null then 'orphan'
          when nlevel(p.%3$spath) >= 64 or length(p.%3$ssort_path) + length(n.segment) >= 2400 then 'cut'
          else 'child'
        end as kind,
        p.%3$spath as parent_path, p.%3$ssort_path as parent_sort, p.%3$sslug_path as parent_slug
      from node n
      left join app_public.collection_item p
        on p.id = n.parent_id and p.collection_id = $3 and %5$s
      where n.parent_id is null or not exists (select 1 from node m where m.id = n.parent_id)
    ),
    walk (id, path, sort_path, slug_path, cut) as (
      select t.id,
        case when t.kind = 'child' then t.parent_path || t.label::ltree else t.label::ltree end,
        case when t.kind = 'child' then t.parent_sort || '/' || t.segment else t.segment end,
        case when t.kind = 'root' then t.slug when t.kind = 'child' then t.parent_slug || '/' || t.slug end,
        t.kind = 'cut'
      from top t
      union all
      select n.id,
        case when d.deep then n.label::ltree else w.path || n.label::ltree end,
        case when d.deep then n.segment else w.sort_path || '/' || n.segment end,
        case when not d.deep then w.slug_path || '/' || n.slug end,
        d.deep
      from walk w
      join node n on n.parent_id = w.id
      cross join lateral (
        select nlevel(w.path) >= 64 or length(w.sort_path) + length(n.segment) >= 2400 as deep
      ) d
    )
  $sql$,
    case
      when p_ids is null or v_field_id is null then
        'select i.id from app_public.collection_item i where i.collection_id = $3'
      else format(
        'select x from unnest($1::uuid[]) x
         union
         select v.item_id from affected a
         join app_private.collection_item_value v
           on v.field_id = $2 and v.ref_value = a.id and v.%s',
        case when p_live then 'in_published' else 'in_draft' end
      )
    end,
    v_data,
    v_prefix,
    case when p_live then 'i.published_data is not null' else 'i.deleted_at is null' end,
    case when p_live then 'p.published_data is not null' else 'p.deleted_at is null' end,
    format(
      'case when $6::text is not null and %1$s ->> $6 ~ ''^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'' then %1$s ->> $6 end',
      v_data
    ),
    case when p_ids is null then 'true' else 'i.id in (select a.id from affected a)' end
  );
  execute v_walk || $sql$
    select (select array_agg(a.id) from affected a), (select count(*)::integer from node),
      array_agg(w.id), array_agg(w.path), array_agg(w.sort_path), array_agg(w.slug_path),
      array_agg(w.cut), array_agg(n.held_slug)
    from walk w join node n on n.id = w.id
  $sql$
  into v_affected, v_nodes, v_ids, v_paths, v_sorts, v_slugs, v_cuts, v_held
  using p_ids, v_field_id, p_collection_id, v_collection.parent_field, v_collection.sortable, v_collection.slug_field;

  if coalesce(cardinality(v_ids), 0) < v_nodes then
    execute v_walk || $sql$,
      unreached as (
        select n.* from node n where not exists (select 1 from walk w where w.id = n.id)
      ),
      up (start, id, depth) as (
        select u.id, u.parent_id, 1 from unreached u
        union all
        select up.start, u.parent_id, up.depth + 1
        from up join unreached u on u.id = up.id
        where up.id <> up.start and up.depth < 64
      ),
      cycle_root as (
        select distinct up.start as id from up where up.id = up.start
      ),
      rewalk (id, path, sort_path, slug_path, cut) as (
        select u.id, u.label::ltree, u.segment, null::text, false
        from unreached u where exists (select 1 from cycle_root c where c.id = u.id)
        union all
        select n.id, w.path || n.label::ltree, w.sort_path || '/' || n.segment, null::text, false
        from rewalk w
        join unreached n on n.parent_id = w.id
        where nlevel(w.path) < 64 and not exists (select 1 from cycle_root c where c.id = n.id)
      ),
      placed as (
        select * from walk
        union all
        select * from rewalk
        union all
        select u.id, u.label::ltree, u.segment, null::text, false
        from unreached u where not exists (select 1 from rewalk r where r.id = u.id)
      )
      select array_agg(p.id), array_agg(p.path), array_agg(p.sort_path), array_agg(p.slug_path),
        array_agg(p.cut), array_agg(n.held_slug)
      from placed p join node n on n.id = p.id
    $sql$
    into v_ids, v_paths, v_sorts, v_slugs, v_cuts, v_held
    using p_ids, v_field_id, p_collection_id, v_collection.parent_field, v_collection.sortable, v_collection.slug_field;
  end if;

  return query execute format($sql$
    with
    claimed as (
      select p.*, case when length(p.slug_path) <= 2000 then p.slug_path end as wanted
      from unnest($1::uuid[], $2::ltree[], $3::text[], $4::text[], $5::boolean[], $6::text[])
        as p(id, path, sort_path, slug_path, cut, held_slug)
    ),
    outside as (
      select o.id, o.%1$sslug_path as slug_path
      from app_public.collection_item o
      where o.collection_id = $8
        and o.%1$sslug_path in (select c.wanted from claimed c where c.wanted is not null)
        and not exists (select 1 from unnest($7::uuid[]) a(id) where a.id = o.id)
    ),
    ranked as (
      select c.*, o.id as outside_holder,
        row_number() over claim_order as claim,
        first_value(c.id) over claim_order as winner
      from claimed c
      left join outside o on o.slug_path = c.wanted
      window claim_order as (
        partition by c.wanted
        order by (c.held_slug is not distinct from c.wanted) desc, c.id
      )
    ),
    loser as (
      select r.id, r.sort_path, r.wanted, coalesce(r.outside_holder, r.winner) as holder
      from ranked r
      where r.wanted is not null and (r.outside_holder is not null or r.claim > 1)
    )
    select a.id, r.path, r.sort_path,
      case when not exists (
        select 1 from loser l
        where r.sort_path collate "C" >= l.sort_path
          and r.sort_path collate "C" < l.sort_path || '0'
      ) then r.wanted end,
      coalesce(r.cut or (r.slug_path is not null and r.wanted is null), false),
      l.wanted, l.holder
    from unnest($7::uuid[]) a(id)
    left join ranked r on r.id = a.id
    left join loser l on l.id = a.id
  $sql$, v_prefix)
  using v_ids, v_paths, v_sorts, v_slugs, v_cuts, v_held, v_affected, p_collection_id;
end;
$$;

comment on function app_private.collection_paths(uuid, uuid[], boolean) is 'Draft or, with `p_live`, live paths of the given items and their descendants (all items for null `p_ids`); missing or offline parents and parentless cycles make roots. `cut` marks restarts at depth 64; `taken_slug` a slug path `holder_id` holds.';


-- 100k items: leaf save +2 ms over a flat collection; moving or renaming a 10k-item subtree 0.3 s.
create or replace function app_private.refresh_collection_paths(
  p_collection_id uuid,
  p_ids uuid[],
  p_live boolean,
  p_strict boolean default false
) returns uuid[]
language plpgsql volatile set jit = off as $$
declare
  v_moved uuid[];
  v_collection app_public.collection;
  v_ids uuid[];
  v_paths ltree[];
  v_sorts text[];
  v_slugs text[];
  v_cut uuid[];
  v_taken jsonb;
begin
  select * into v_collection from app_public.collection where id = p_collection_id;
  if v_collection.parent_field is null or (p_live and not v_collection.publishable) then
    execute format(
      'update app_public.collection_item
       set %1$spath = null, %1$ssort_path = null, %1$sslug_path = null
       where collection_id = $1 and ($2::uuid[] is null or id = any ($2)) and %1$ssort_path is not null',
      case when p_live then 'published_' else '' end
    ) using p_collection_id, p_ids;
    return null;
  end if;

  select array_agg(p.id order by p.id), array_agg(p.path order by p.id),
    array_agg(p.sort_path order by p.id), array_agg(p.slug_path order by p.id),
    array_agg(p.id) filter (where p.cut and p.taken_slug is null),
    jsonb_agg(
      app_private.value_conflict(p.id, v_collection.slug_field, p.taken_slug, false, p.holder_id)
      order by p.id
    ) filter (where p.taken_slug is not null and p.id = any (p_ids))
  into v_ids, v_paths, v_sorts, v_slugs, v_cut, v_taken
  from app_private.collection_paths(p_collection_id, p_ids, p_live) p;
  if v_ids is null then
    return null;
  end if;
  if p_strict and not p_live and v_cut is not null then
    raise exception 'Items of a tree can sit at most 64 levels deep'
      using errcode = 'BL017', detail = json_build_object(
        'field', v_collection.parent_field, 'reason', 'depth', 'ids', v_cut
      )::text;
  end if;
  if p_strict and v_taken is not null then
    raise exception 'Another item already uses this slug path' using errcode = 'BL015', detail = v_taken::text;
  end if;

  if p_live then
    with moved as (
      update app_public.collection_item i
      set published_path = n.path, published_sort_path = n.sort_path, published_slug_path = n.slug_path
      from unnest(v_ids, v_paths, v_sorts, v_slugs) as n(id, path, sort_path, slug_path)
      where i.id = n.id
        and (i.published_path, i.published_sort_path, i.published_slug_path)
          is distinct from (n.path, n.sort_path, n.slug_path)
      returning i.id, old.published_path as old_path
    ),
    named as (
      select array_agg(replace(x::text, '-', '_')) as labels
      from (select unnest(p_ids) union select m.id from moved m) t(x)
    )
    select array_agg(m.id order by m.id) into v_moved
    from moved m, named n
    where m.id <> all (p_ids)
      and not coalesce(
        (string_to_array(m.old_path::text, '.'))[:nlevel(m.old_path) - 1] && n.labels,
        false
      );
  else
    update app_public.collection_item i
    set path = n.path, sort_path = n.sort_path, slug_path = n.slug_path
    from unnest(v_ids, v_paths, v_sorts, v_slugs) as n(id, path, sort_path, slug_path)
    where i.id = n.id
      and (i.path, i.sort_path, i.slug_path) is distinct from (n.path, n.sort_path, n.slug_path);
  end if;
  return v_moved;
end;
$$;

comment on function app_private.refresh_collection_paths(uuid, uuid[], boolean, boolean) is 'Stores the paths from `collection_paths`, writing only changed rows. With `p_strict` a taken slug path raises `BL015` and a draft deeper than 64 levels raises `BL017`; live paths cut there. Clears paths of collections that are no tree. Returns the live items whose path changed while no item above them was among `p_ids` or changed too.';
