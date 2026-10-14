create or replace function app_private.document_ids(p_key text, p_ids jsonb) returns uuid[]
language plpgsql immutable as $$
begin
  if jsonb_typeof(p_ids) is distinct from 'array' or jsonb_array_length(p_ids) not between 1 and 500 or exists (
    select from jsonb_array_elements(p_ids) as e where not pg_input_is_valid(e #>> '{}', 'uuid') or jsonb_typeof(e) <> 'string'
  ) then
    raise exception '% takes 1 to 500 document ids', p_key using errcode = 'BL013';
  end if;
  return array(select (e #>> '{}')::uuid from jsonb_array_elements(p_ids) as e);
end;
$$;

comment on function app_private.document_ids(text, jsonb) is 'A JSON list of 1 to 500 document ids; raises `BL013` for anything else.';


create or replace function app_private.document_parent_ids(p_condition jsonb) returns jsonb
language sql immutable as $$
  select case
    when jsonb_typeof(p_condition) = 'string' then jsonb_build_array(p_condition)
    when jsonb_typeof(p_condition) is distinct from 'object' then null
    when p_condition - 'eq' = '{}' then jsonb_build_array(p_condition -> 'eq')
    when p_condition - 'in' = '{}' then p_condition -> 'in'
  end
$$;

comment on function app_private.document_parent_ids(jsonb) is 'The document ids a `$parent` condition names as a JSON list: an id, `eq` or `in`; null for any other shape.';


create or replace function app_private.document_parent_sql(p_live boolean, p_condition jsonb) returns text
language plpgsql stable as $$
declare
  v_ids jsonb := app_private.document_parent_ids(p_condition);
  v_nodes uuid[];
begin
  if jsonb_typeof(p_condition) = 'null' then
    select array_agg(p.id) into v_nodes from app_private.document_node p where p.live = p_live and p.node_type = 'folder';
    return case when v_nodes is null then 't.parent_id is null'
      else format('(t.parent_id is null or t.parent_id = any (%L::uuid[]))', v_nodes) end;
  end if;
  if v_ids is null then
    raise exception '$parent takes a document id, null, eq or in' using errcode = 'BL013';
  end if;
  select array_agg(p.id) into v_nodes
  from app_private.document_node p
  where p.live = p_live and p.document_id = any (app_private.document_ids('$parent', v_ids));
  return case
    when v_nodes is null then 'false'
    when cardinality(v_nodes) = 1 then format('t.parent_id = %L', v_nodes[1])
    else format('t.parent_id = any (%L::uuid[])', v_nodes)
  end;
end;
$$;

comment on function app_private.document_parent_sql(boolean, jsonb) is 'SQL testing that node `t` sits directly below one of the documents `p_condition` names or, for null, at the top level, where folders are transparent. Parents and folders are looked up first, so the planner sees their node ids.';


create or replace function app_private.document_subtrees_sql(p_live boolean, p_key text, p_anchors jsonb) returns text
language plpgsql stable as $$
declare
  v_anchors jsonb := case when jsonb_typeof(p_anchors) = 'array' then p_anchors else jsonb_build_array(p_anchors) end;
  v_tests text;
begin
  if jsonb_array_length(v_anchors) > 50 then
    raise exception '% takes 1 to 50 documents', p_key using errcode = 'BL013';
  end if;
  select string_agg(app_private.sort_path_range_sql('t.sort_path', quote_literal(n.sort_path)), ' or ')
  into v_tests
  from app_private.document_node n
  where n.live = p_live and n.document_id = any (app_private.document_ids(p_key, v_anchors));
  return coalesce('(' || v_tests || ')', 'false');
end;
$$;

comment on function app_private.document_subtrees_sql(boolean, text, jsonb) is 'SQL selecting nodes `t` at or below document `p_anchors`, or below any of a list of up to 50, in the draft or with `p_live` the live tree; `false` when none of them is in that tree.';


create or replace function app_private.document_key_sql(p_live boolean, p_key text, p_condition jsonb) returns text
language plpgsql stable as $$
declare
  v_test text;
begin
  v_test := case p_key
    when '$id' then app_private.filter_condition_sql(p_key, 'uuid', p_condition, 't.document_id')
    when '$type' then app_private.filter_condition_sql(p_key, 'text', p_condition, 't.type', 't.type is null')
    when '$slugPath' then app_private.filter_condition_sql(p_key, 'path', p_condition, 't.slug_path')
    when '$parent' then app_private.document_parent_sql(p_live, p_condition)
    when '$within' then app_private.document_subtrees_sql(p_live, p_key, p_condition)
    when '$notWithin' then format('(%s) is not true', app_private.document_subtrees_sql(p_live, p_key, p_condition))
    when '$createdAt' then app_private.filter_condition_sql(p_key, 'time', p_condition, 'd.created_at')
    when '$updatedAt' then app_private.filter_condition_sql(p_key, 'time', p_condition, 'v.updated_at')
    when '$publishedAt' then app_private.filter_condition_sql(p_key, 'time', p_condition, 'v.published_at', 'v.published_at is null')
  end;
  if v_test is null then
    raise exception 'Documents have no filter key %', p_key using errcode = 'BL013';
  end if;
  return v_test;
end;
$$;

comment on function app_private.document_key_sql(boolean, text, jsonb) is 'A test over node `t`, its variant `v` and document `d` for one filter key, as `documentItemsList` documents them.';


create or replace function app_private.document_items_from(
  p_live boolean,
  p_context app_public.document_variant_context,
  p_filter jsonb,
  p_sort text
) returns text
language plpgsql stable as $$
declare
  v_branches integer[] := '{}';
  v_tests text[] := '{}';
  v_document boolean := p_sort = '$createdAt';
  v_part record;
begin
  for v_part in select * from app_private.filter_parts(p_filter) loop
    v_branches := v_branches || v_part.branch;
    v_tests := v_tests || app_private.document_key_sql(p_live, v_part.key, v_part.condition);
    v_document := v_document or v_part.key = '$createdAt';
  end loop;
  return format(
    ' from app_private.document_node t cross join lateral app_private.document_variant_pick(t.document_id, %1$L, %2$L::timestamptz, %3$L::uuid[]) v%4$s where %5$s',
    p_live, (p_context).at, (p_context).variants,
    case when v_document then ' join app_public.document d on d.id = t.document_id' else '' end,
    concat_ws(' and ', format('t.live = %L and t.node_type = ''document''', p_live), app_private.filter_where_sql(v_branches, v_tests))
  );
end;
$$;

comment on function app_private.document_items_from(boolean, app_public.document_variant_context, jsonb, text) is 'FROM and WHERE clause over the document nodes `t` of the draft or live tree with the variant `v` the context picks, and document `d` when the filter or sort `p_sort` needs it.';


create or replace function app_private.document_sort_column(p_live boolean, p_sort text, p_filter jsonb) returns text
language sql immutable as $$
  select case p_sort
    when '$tree' then case
      when jsonb_typeof(parent.ids) = 'array' and jsonb_array_length(parent.ids) = 1 then 't.order_index'
      else 't.sort_path'
    end
    when '$name' then 't.name'
    when '$createdAt' then 'd.created_at'
    when '$updatedAt' then 'v.updated_at'
    when '$publishedAt' then case when p_live then 'v.published_at' else 'coalesce(v.published_at, ''infinity'')' end
  end
  from (select app_private.document_parent_ids(p_filter -> '$parent') as ids) as parent
$$;

comment on function app_private.document_sort_column(boolean, text, jsonb) is 'The SQL value a page sorted by `p_sort` orders on; null for an unknown sort. Siblings of one `$parent` order on their own index.';


-- Takes rows and a lateral tree path, never a sublink, so it inlines and its row fields read single columns.
create or replace function app_private.document_item_of(
  t app_private.document_node,
  v app_public.document_variant,
  p_created_at timestamptz,
  p_tree_path uuid[],
  p_context app_public.document_variant_context,
  p_fields text[]
) returns app_public.document_item
language sql immutable as $$
  select row(
    t.document_id, t.type, t.name, t.slug_path, p_tree_path, p_tree_path[cardinality(p_tree_path) - 1],
    row(v.id, v.display_name, v.start_at, v.end_at)::app_public.document_item_variant,
    v.status,
    case
      when p_fields is null then case when t.live then v.published_metadata else v.current_metadata end -> 'fields'
      else app_private.pick_keys(case when t.live then v.published_metadata else v.current_metadata end -> 'fields', p_fields)
    end,
    v.published_at, p_created_at, v.updated_at, t.live, p_context, p_fields
  )::app_public.document_item
$$;

comment on function app_private.document_item_of(app_private.document_node, app_public.document_variant, timestamptz, uuid[], app_public.document_variant_context, text[]) is 'The document item of node `t` showing variant `v`, with the meta fields of the tree''s side narrowed to `p_fields` (all when null).';

grant execute on function app_private.document_item_of(app_private.document_node, app_public.document_variant, timestamptz, uuid[], app_public.document_variant_context, text[]) to ":DB_ROLE_USER";


-- 57k pages: `$tree`, `$name`, `$parent` and `$within` pages walk indexes (1-3 ms, 500 rows 7 ms, offset 5,000 10 ms);
-- `$createdAt`, `$updatedAt` and `$publishedAt` pick a variant for every match before sorting
-- (site-wide 80 ms, one type 35 ms, one section 1.3 ms; 15k pages site-wide 20 ms). Counts: 6-20 ms.
create or replace function app_private.document_page_sql(
  p_live boolean,
  p_context app_public.document_variant_context,
  p_filter jsonb,
  p_sort text,
  p_desc boolean,
  p_after uuid,
  p_limit integer,
  p_offset integer,
  p_fields text[]
) returns text
language plpgsql stable as $$
declare
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_sort text := app_private.document_sort_column(p_live, p_sort, p_filter);
  v_anchor text;
begin
  if v_sort is null then
    raise exception 'Documents cannot be sorted by %', p_sort using errcode = 'BL013';
  end if;
  if p_after is not null then
    execute format('select format(''(%%L, %%L)'', %s, t.document_id)%s and t.document_id = %L',
      v_sort, app_private.document_items_from(p_live, p_context, null, p_sort), p_after) into v_anchor;
    if v_anchor is null then
      raise exception 'Document % is not part of this listing', p_after using errcode = 'BL014';
    end if;
  end if;
  return format(
    'select (app_private.document_item_of(t, v, d.created_at, tp.ids, row(%1$L::timestamptz, %2$L::uuid[])::app_public.document_variant_context, %3$L::text[])).*'
    || ' from (select t.id as node_id, v.id as variant_id, t.path, %4$s as sort_value, t.document_id%5$s%6$s'
    || ' order by %4$s %7$s, t.document_id %7$s limit %8$s offset %9$s) as page'
    || ' join app_private.document_node t on t.live = %10$L and t.id = page.node_id'
    || ' join app_public.document_variant v on v.id = page.variant_id'
    || ' join app_public.document d on d.id = page.document_id'
    || ' cross join lateral (select array('
    ||   'select n.document_id from unnest(string_to_array(page.path::text, ''.'')) with ordinality as l(label, position)'
    ||   ' join app_private.document_node n on n.live = %10$L and n.id = replace(l.label, ''_'', ''-'')::uuid'
    ||   ' where n.node_type = ''document'' order by l.position'
    || ') as ids offset 0) as tp'
    || ' order by page.sort_value %7$s, page.document_id %7$s',
    (p_context).at, (p_context).variants, p_fields, v_sort,
    app_private.document_items_from(p_live, p_context, p_filter, p_sort),
    case when v_anchor is null then '' else format(' and (%s, t.document_id) %s %s', v_sort, case when p_desc then '<' else '>' end, v_anchor) end,
    v_direction, p_limit, p_offset, p_live
  );
end;
$$;

comment on function app_private.document_page_sql(boolean, app_public.document_variant_context, jsonb, text, boolean, uuid, integer, integer, text[]) is 'Page query for `documentItemsList`: matching items sorted by `p_sort` (see `document_sort_column`), continuing after document `p_after` or skipping `p_offset` items. Raises `BL013` for an unknown sort and `BL014` when the cursor document is not in the tree or shows no variant.';


create or replace function app_public.document_items(
  p_published boolean default false,
  p_context app_public.document_variant_context default null,
  p_filter jsonb default null,
  p_sort text default null,
  p_desc boolean default false,
  p_after uuid default null,
  p_first integer default 50,
  p_offset integer default null,
  p_fields text[] default null
) returns setof app_public.document_item
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off
rows 50 as $$
begin
  perform app_private.assert_content_read(p_published);
  return query execute app_private.document_page_sql(
    p_published, p_context, p_filter, coalesce(p_sort, '$tree'), coalesce(p_desc, false), p_after,
    app_private.page_limit(p_first), app_private.page_offset(p_after, p_offset), p_fields
  );
end;
$$;

comment on function app_public.document_items(boolean, app_public.document_variant_context, jsonb, text, boolean, uuid, integer, integer, text[]) is E'@behavior +queryField:resource:list -queryField:resource:connection -listPageArgs\nOne page of pages from the draft tree (needs `content_read`) or with `pPublished` the live one, each showing the variant `pContext` picks; pages without one are left out, folders always. `pFilter` maps `$id`, `$type`, `$slugPath` (e.g. `about/team`, slashes around it ignored), `$createdAt` (the document''s), `$updatedAt` and `$publishedAt` (the variant''s; never-published drafts have none) to a value or a condition object: `eq`, `in` (up to 500 values), `gt`, `gte` and `lt`, `lte` test the value; `ne` and `notIn` also match pages without one; `exists` tests for one, as `null` does for its absence. `$parent` takes the document id of the page directly above, `in` with several, or null for the top level. `$within` and `$notWithin` take a document id or up to 50, matching those pages and everything below them. `$or` (2 to 8 objects) and `$not` combine conditions one level deep, at most 16 in all; `$not` matches exactly the pages its conditions do not. `pSort` takes `$tree` (depth-first, the default), `$name`, `$createdAt`, `$updatedAt` or `$publishedAt` (never-published drafts last ascending); `pAfter` continues after that document, `pOffset` instead skips up to 10,000 pages. `pFields` narrows `data` to those top-level meta fields. At most 500 pages per page.';


create or replace function app_public.document_items_count(
  p_published boolean default false,
  p_context app_public.document_variant_context default null,
  p_filter jsonb default null,
  p_cap integer default 10000
) returns integer
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off as $$
begin
  perform app_private.assert_content_read(p_published);
  return app_private.capped_count(app_private.document_items_from(p_published, p_context, p_filter, null), p_cap);
end;
$$;

comment on function app_public.document_items_count(boolean, app_public.document_variant_context, jsonb, integer) is 'How many pages `documentItemsList` would match, counting up to `pCap` + 1; a result above `pCap` means "more than".';


create or replace function app_public.document_item_ancestors(p_item app_public.document_item)
returns setof app_public.document_item
language sql stable rows 4 as $$
  select (app_private.document_item_of(t, v, d.created_at, p_item.tree_path[1 : a.position::integer], p_item.context, p_item.fields)).*
  from (
    select a.id, a.position
    from unnest(p_item.tree_path[1 : cardinality(p_item.tree_path) - 1]) with ordinality as a(id, position)
    offset 0
  ) a
  join app_private.document_node t on t.live = p_item.live and t.document_id = a.id
  cross join lateral app_private.document_variant_pick(t.document_id, p_item.live, (p_item.context).at, (p_item.context).variants) v
  join app_public.document d on d.id = t.document_id
  order by a.position
$$;

comment on function app_public.document_item_ancestors(app_public.document_item) is E'@behavior +typeField:resource:list -typeField:resource:connection -queryField:resource:list -queryField:resource:connection -listPageArgs\nThe pages above, topmost first, read like the item itself: from the same tree, showing the variant the same context picks and with the same meta fields. Pages without such a variant are left out.';

grant execute on function app_public.document_item_ancestors(app_public.document_item) to ":DB_ROLE_USER";
