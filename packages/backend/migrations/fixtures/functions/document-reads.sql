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


create or replace function app_private.document_filter_type(p_filter jsonb) returns text
language sql immutable as $$
  select case
    when jsonb_typeof(p_filter -> '$type') = 'string' then p_filter ->> '$type'
    when jsonb_typeof(p_filter #> '{$type,eq}') = 'string' then p_filter #>> '{$type,eq}'
    when jsonb_typeof(p_filter #> '{$type,in}') = 'array' and jsonb_array_length(p_filter #> '{$type,in}') = 1
      then p_filter #>> '{$type,in,0}'
  end
$$;

comment on function app_private.document_filter_type(jsonb) is 'The one document type a filter names at its top level, as a value, `eq` or a one-element `in`; null otherwise.';


create or replace function app_private.document_meta_field(p_type text, p_key text) returns app_private.index_field
language plpgsql stable as $$
declare
  v_field app_private.index_field;
begin
  if p_type is null then
    raise exception 'Meta field % needs a single $type', p_key using errcode = 'BL013';
  end if;
  select * into v_field from app_private.index_field
  where document_type = p_type and key = p_key and retired_at is null;
  if not found then
    raise exception 'Meta field % of type % is not indexed', p_key, p_type using errcode = 'BL013';
  end if;
  return v_field;
end;
$$;

comment on function app_private.document_meta_field(text, text) is 'The active indexed meta field `p_key` of document type `p_type`; raises `BL013` without a type or when the type does not index it.';


-- Value conditions also narrow the documents through the value index, so selective values drive the scan
-- (57k pages, 30 of 23k posts in a category: listing 15 -> 2 ms, by date 76 -> 4 ms, count 47 -> 1 ms; 5.8k: count 56 -> 25 ms).
create or replace function app_private.document_meta_key_sql(
  p_live boolean,
  p_type text,
  p_key text,
  p_condition jsonb,
  p_sort text,
  out o_join text,
  out o_test text
)
language plpgsql stable as $$
declare
  v_field app_private.index_field := app_private.document_meta_field(p_type, p_key);
  v_alias text := 'm' || v_field.id;
  v_test record;
begin
  if v_field.multiple then
    o_test := app_private.list_field_sql('app_private.document_variant_value', 'variant_id = v.id', v_field,
      p_live, p_live, p_condition, v_alias);
    return;
  end if;
  if p_key = p_sort then
    o_test := (app_private.field_value_test(v_field, p_live, p_condition, 's')).o_test;
    return;
  end if;
  v_test := app_private.field_value_test(v_field, p_live, p_condition, v_alias);
  o_join := format(' left join app_private.document_variant_value %1$I on %1$I.variant_id = v.id and %2$s',
    v_alias, app_private.value_row_sql(v_field, p_live, v_alias));
  o_test := v_test.o_test || case when v_test.o_ops <@ '{some,exists}' then format(
    ' and t.document_id in (select pv.document_id from app_private.document_variant_value pm'
    || ' join app_public.document_variant pv on pv.id = pm.variant_id where %s and %s)',
    app_private.value_row_sql(v_field, p_live, 'pm'),
    (app_private.field_value_test(v_field, p_live, p_condition, 'pm')).o_test) else '' end;
end;
$$;

comment on function app_private.document_meta_key_sql(boolean, text, text, jsonb, text) is 'A test on indexed meta field `p_key` of the variant `v`, with the left join of its value row (alias `m<field id>`) for single-valued fields, or on the sort value row `s` when the read sorts by it; variants without rows count as having no value.';


create or replace function app_private.document_key_sql(
  p_live boolean,
  p_type text,
  p_key text,
  p_condition jsonb,
  p_sort text,
  out o_join text,
  out o_test text
)
language plpgsql stable as $$
begin
  if p_key not like '$%' then
    select * into o_join, o_test from app_private.document_meta_key_sql(p_live, p_type, p_key, p_condition, p_sort);
    return;
  end if;
  o_test := case p_key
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
  if o_test is null then
    raise exception 'Documents have no filter key %', p_key using errcode = 'BL013';
  end if;
end;
$$;

comment on function app_private.document_key_sql(boolean, text, text, jsonb, text) is 'A join and a test over node `t`, its variant `v` and document `d` for one filter key, as `documentItemsList` documents them; meta keys need the single type `p_type`, and the meta sort key `p_sort` tests its sort value row.';


create or replace function app_private.document_pick_sql(
  p_live boolean,
  p_context app_public.document_variant_context
) returns text
language sql immutable as $$
  select format('app_private.document_variant_pick(t.document_id, %L, %L::timestamptz, %L::uuid[])',
    p_live, (p_context).at, (p_context).variants)
$$;

comment on function app_private.document_pick_sql(boolean, app_public.document_variant_context) is 'SQL of the variant pick of node `t` for a read''s tree and context.';


create or replace function app_private.document_items_where(
  p_live boolean,
  p_filter jsonb,
  p_sort text,
  p_type text,
  out o_joins text,
  out o_where text
)
language plpgsql stable as $$
declare
  v_joins text[] := '{}';
  v_branches integer[] := '{}';
  v_tests text[] := '{}';
  v_document boolean := p_sort = '$createdAt';
  v_part record;
  v_key record;
begin
  for v_part in select * from app_private.filter_parts(p_filter) loop
    v_key := app_private.document_key_sql(p_live, p_type, v_part.key, v_part.condition, p_sort);
    if v_key.o_join is not null and v_key.o_join <> all (v_joins) then
      v_joins := v_joins || v_key.o_join;
    end if;
    v_branches := v_branches || v_part.branch;
    v_tests := v_tests || v_key.o_test;
    v_document := v_document or v_part.key = '$createdAt';
  end loop;
  o_joins := case when v_document then ' join app_public.document d on d.id = t.document_id' else '' end
    || array_to_string(v_joins, '');
  o_where := concat_ws(' and ', format('t.live = %L and t.node_type = ''document''', p_live),
    app_private.filter_where_sql(v_branches, v_tests));
end;
$$;

comment on function app_private.document_items_where(boolean, jsonb, text, text) is 'The joins after the variant pick `v` (document `d` when the filter or sort `p_sort` needs it, value rows of meta conditions of type `p_type`) and the WHERE conditions over node `t` of a filter.';


create or replace function app_private.document_items_from(
  p_live boolean,
  p_context app_public.document_variant_context,
  p_filter jsonb,
  p_sort text,
  p_type text
) returns text
language plpgsql stable as $$
declare
  v_parts record := app_private.document_items_where(p_live, p_filter, p_sort, p_type);
begin
  return format(' from app_private.document_node t cross join lateral %s v%s%s where %s',
    app_private.document_pick_sql(p_live, p_context), v_parts.o_joins,
    case when p_sort not like '$%' then format(' left join app_private.document_variant_value s on s.variant_id = v.id and %s',
      app_private.value_row_sql(app_private.document_meta_field(p_type, p_sort), p_live, 's')) else '' end,
    v_parts.o_where);
end;
$$;

comment on function app_private.document_items_from(boolean, app_public.document_variant_context, jsonb, text, text) is 'FROM and WHERE clause over the document nodes `t` of the draft or live tree with the variant `v` the context picks, the joins `document_items_where` adds, and the value row (alias `s`) of a meta sort `p_sort`.';


create or replace function app_private.document_sort_column(p_live boolean, p_sort text, p_filter jsonb, p_type text) returns text
language plpgsql stable as $$
declare
  v_field app_private.index_field;
  v_parents jsonb := app_private.document_parent_ids(p_filter -> '$parent');
  v_column text;
begin
  if p_sort not like '$%' then
    v_field := app_private.document_meta_field(p_type, p_sort);
    if v_field.multiple or v_field.kind = 'boolean' then
      raise exception 'Meta field % cannot be sorted by', p_sort using errcode = 'BL013';
    end if;
    return format('s.%I', app_private.index_value_column(v_field.kind));
  end if;
  v_column := case p_sort
    when '$tree' then case
      when jsonb_typeof(v_parents) = 'array' and jsonb_array_length(v_parents) = 1 then 't.order_index'
      else 't.sort_path'
    end
    when '$name' then 't.name'
    when '$createdAt' then 'd.created_at'
    when '$updatedAt' then 'v.updated_at'
    when '$publishedAt' then case when p_live then 'v.published_at' else 'coalesce(v.published_at, ''infinity'')' end
  end;
  if v_column is null then
    raise exception 'Documents cannot be sorted by %', p_sort using errcode = 'BL013';
  end if;
  return v_column;
end;
$$;

comment on function app_private.document_sort_column(boolean, text, jsonb, text) is 'The SQL value a page sorted by `p_sort` orders on: a system order, or a single-valued non-boolean meta field of type `p_type` on value row `s`; raises `BL013` for anything else. Siblings of one `$parent` order on their own index.';


-- Stays inlinable while callers pass rows and a lateral tree path, so `(...).*` reads plain columns.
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


-- Meta sorts walk the value index in two arms, values and empty rows, each stopping after a page; the pick is
-- checked behind `offset 0`, as its estimate otherwise makes every post look sorted first
-- (57k pages, 23k posts by date: 59 -> 2 ms, with a date range 3 ms, draft 4 ms).
create or replace function app_private.document_meta_page_sql(
  p_live boolean,
  p_context app_public.document_variant_context,
  p_filter jsonb,
  p_sort text,
  p_type text,
  p_desc boolean,
  p_anchor text,
  p_anchor_tie uuid,
  p_limit integer,
  p_offset integer
) returns text
language plpgsql stable as $$
declare
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_compare text := case when p_desc then '<' else '>' end;
  v_field app_private.index_field := app_private.document_meta_field(p_type, p_sort);
  v_column text := format('s.%I', app_private.index_value_column(v_field.kind));
  v_parts record := app_private.document_items_where(p_live, p_filter, p_sort, p_type);
  v_from text := format(
    ' from app_private.document_variant_value s join app_public.document_variant sv on sv.id = s.variant_id'
    || ' join app_private.document_node t on t.live = %1$L and t.document_id = sv.document_id'
    || ' cross join lateral (select p.* from %2$s p where p.id = s.variant_id offset 0) v%3$s where %4$s and %5$s',
    p_live, app_private.document_pick_sql(p_live, p_context), v_parts.o_joins, v_parts.o_where,
    app_private.value_row_sql(v_field, p_live, 's'));
  v_arm text := '(select %1$s as branch, t.id as node_id, v.id as variant_id, t.path, %2$s as sort_value, s.variant_id as tie, t.document_id%3$s and %4$s order by %5$s limit %6$s)';
  v_arms text[] := '{}';
begin
  if p_anchor_tie is null or (p_anchor is not null) or p_desc then
    v_arms := v_arms || format(v_arm, 0, v_column, v_from,
      v_column || ' is not null' || case when p_anchor is not null
        then format(' and (%s, s.variant_id) %s (%L, %L)', v_column, v_compare, p_anchor, p_anchor_tie) else '' end,
      format('%1$s %2$s, s.variant_id %2$s', v_column, v_direction), p_limit + p_offset);
  end if;
  if p_anchor_tie is null or p_anchor is null or not p_desc then
    v_arms := v_arms || format(v_arm, 1, v_column, v_from,
      app_private.empty_index_row_sql('s') || case when p_anchor_tie is not null and p_anchor is null
        then format(' and s.variant_id %s %L', v_compare, p_anchor_tie) else '' end,
      format('s.variant_id %s', v_direction), p_limit + p_offset);
  end if;
  return format(
    'select node_id, variant_id, path, sort_value, tie, document_id from (%1$s) as arms'
    || ' order by branch %2$s, sort_value %2$s, tie %2$s limit %3$s offset %4$s',
    array_to_string(v_arms, ' union all '), v_direction, p_limit, p_offset);
end;
$$;

comment on function app_private.document_meta_page_sql(boolean, app_public.document_variant_context, jsonb, text, text, boolean, text, uuid, integer, integer) is 'Page rows of a read sorted by meta field `p_sort`, driven by its value rows: values in order, then pages without a value (first when descending), after the cursor value `p_anchor` and variant `p_anchor_tie`. Pages whose variant has no value rows yet are left out.';


-- 57k pages: `$tree`, `$name`, `$parent` and `$within` walk indexes (1-3 ms, 500 rows 7 ms, offset 5,000 10 ms); timestamp
-- sorts pick a variant per match first (site-wide 80 ms, one type 35 ms, one section 1.3 ms; 15k pages 20 ms). Counts: 6-20 ms.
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
  v_type text := app_private.document_filter_type(p_filter);
  v_sort text := app_private.document_sort_column(p_live, p_sort, p_filter, v_type);
  v_meta boolean := p_sort not like '$%';
  v_value text;
  v_tie uuid;
  v_rows integer;
  v_page text;
begin
  if p_after is not null then
    execute format('select %s::text, %s%s and t.document_id = %L', v_sort, case when v_meta then 'v.id' else 't.document_id' end,
      app_private.document_items_from(p_live, p_context, null, p_sort, v_type), p_after) into v_value, v_tie;
    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception 'Document % is not part of this listing', p_after using errcode = 'BL014';
    end if;
  end if;
  v_page := case when v_meta
    then app_private.document_meta_page_sql(p_live, p_context, p_filter, p_sort, v_type, p_desc, v_value, v_tie, p_limit, p_offset)
    else format(
      'select t.id as node_id, v.id as variant_id, t.path, %1$s as sort_value, t.document_id as tie, t.document_id%2$s%3$s'
      || ' order by %1$s %4$s, t.document_id %4$s limit %5$s offset %6$s',
      v_sort, app_private.document_items_from(p_live, p_context, p_filter, p_sort, v_type),
      case when p_after is null then '' else format(' and (%s, t.document_id) %s (%L, %L)',
        v_sort, case when p_desc then '<' else '>' end, v_value, p_after) end,
      v_direction, p_limit, p_offset)
  end;
  return format(
    'select (app_private.document_item_of(t, v, d.created_at, tp.ids, row(%1$L::timestamptz, %2$L::uuid[])::app_public.document_variant_context, %3$L::text[])).*'
    || ' from (%4$s) as page'
    || ' join app_private.document_node t on t.live = %5$L and t.id = page.node_id'
    || ' join app_public.document_variant v on v.id = page.variant_id'
    || ' join app_public.document d on d.id = page.document_id'
    || ' cross join lateral (select array('
    ||   'select n.document_id from unnest(string_to_array(page.path::text, ''.'')) with ordinality as l(label, position)'
    ||   ' join app_private.document_node n on n.live = %5$L and n.id = replace(l.label, ''_'', ''-'')::uuid'
    ||   ' where n.node_type = ''document'' order by l.position'
    || ') as ids offset 0) as tp'
    || ' order by page.sort_value %6$s, page.tie %6$s',
    (p_context).at, (p_context).variants, p_fields, v_page, p_live, v_direction
  );
end;
$$;

comment on function app_private.document_page_sql(boolean, app_public.document_variant_context, jsonb, text, boolean, uuid, integer, integer, text[]) is 'Page query for `documentItemsList`: matching items sorted by `p_sort` (see `document_sort_column`), continuing after document `p_after` or skipping `p_offset` items. Raises `BL013` for an unknown sort and `BL014` when the cursor document is not in the tree or shows no variant.';


create or replace function app_private.document_read_problems(p_live boolean, p_filter jsonb, p_sort text) returns text[]
language plpgsql stable as $$
declare
  v_type text := app_private.document_filter_type(p_filter);
  v_problems text[] := '{}';
  v_part record;
begin
  begin
    for v_part in select * from app_private.filter_parts(p_filter) loop
      begin
        perform app_private.document_key_sql(p_live, v_type, v_part.key, v_part.condition, p_sort);
      exception when sqlstate 'BL013' then
        v_problems := v_problems || sqlerrm;
      end;
    end loop;
  exception when sqlstate 'BL013' then
    v_problems := v_problems || sqlerrm;
  end;
  if p_sort is not null then
    begin
      perform app_private.document_sort_column(p_live, p_sort, p_filter, v_type);
    exception when sqlstate 'BL013' then
      v_problems := v_problems || sqlerrm;
    end;
  end if;
  return v_problems;
end;
$$;

comment on function app_private.document_read_problems(boolean, jsonb, text) is 'Every `BL013` problem of a filter and sort: the shape of the filter, or each condition and the sort checked on their own.';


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
  p_published := coalesce(p_published, false);
  perform app_private.assert_content_read(p_published);
  return query execute app_private.document_page_sql(
    p_published, p_context, p_filter, coalesce(p_sort, '$tree'), coalesce(p_desc, false), p_after,
    app_private.page_limit(p_first), app_private.page_offset(p_after, p_offset), p_fields
  );
exception when sqlstate 'BL013' then
  perform app_private.refuse_read(sqlerrm, app_private.document_read_problems(p_published, p_filter, coalesce(p_sort, '$tree')));
end;
$$;

comment on function app_public.document_items(boolean, app_public.document_variant_context, jsonb, text, boolean, uuid, integer, integer, text[]) is E'@behavior +queryField:resource:list -queryField:resource:connection -listPageArgs\nOne page of pages from the draft tree (needs `content_read`) or with `pPublished` the live one, each showing the variant `pContext` picks; pages without one are left out, folders always. `pFilter` maps `$id`, `$type`, `$slugPath` (e.g. `about/team`, slashes around it ignored), `$createdAt` (the document''s), `$updatedAt` and `$publishedAt` (the variant''s; never-published drafts have none) to a value or a condition object: `eq`, `in` (up to 500 values), `gt`, `gte` and `lt`, `lte` test the value; `ne` and `notIn` also match pages without one; `exists` tests for one, as `null` does for its absence. With a single `$type` at the top level (a value, `eq` or a one-element `in`), the indexed meta fields of that type take the same conditions; list fields match when one value fits, take `all` (every listed value present) and match `ne`/`notIn` when no value does, and reference fields take `within`. Meta conditions see stored values, not schema defaults. `$parent` takes the document id of the page directly above, `in` with several, or null for the top level. `$within` and `$notWithin` take a document id or up to 50, matching those pages and everything below them. `$or` (2 to 8 objects) and `$not` combine conditions one level deep, at most 16 in all; `$not` matches exactly the pages its conditions do not. `pSort` takes `$tree` (depth-first, the default), `$name`, `$createdAt`, `$updatedAt`, `$publishedAt` (never-published drafts last ascending) or, with a single `$type`, an indexed single-valued non-boolean meta field (pages without a value last ascending, first descending); `pAfter` continues after that document, `pOffset` instead skips up to 10,000 pages. `pFields` narrows `data` to those top-level meta fields. At most 500 pages per page.';


create or replace function app_public.document_items_count(
  p_published boolean default false,
  p_context app_public.document_variant_context default null,
  p_filter jsonb default null,
  p_cap integer default 10000
) returns integer
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off as $$
begin
  p_published := coalesce(p_published, false);
  perform app_private.assert_content_read(p_published);
  return app_private.capped_count(
    app_private.document_items_from(p_published, p_context, p_filter, null, app_private.document_filter_type(p_filter)),
    p_cap
  );
exception when sqlstate 'BL013' then
  perform app_private.refuse_read(sqlerrm, app_private.document_read_problems(p_published, p_filter, null));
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
