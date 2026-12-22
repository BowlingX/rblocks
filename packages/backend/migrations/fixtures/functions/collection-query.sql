create or replace function app_private.readable_collection(p_name text, p_published boolean) returns app_public.collection
language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
begin
  select * into v_collection from app_public.collection where name = p_name;
  if not found then
    raise exception 'Collection % does not exist', p_name using errcode = 'BL024';
  end if;
  perform app_private.assert_content_read(p_published and v_collection.public_read);
  return v_collection;
end;
$$;

comment on function app_private.readable_collection(text, boolean) is 'The collection `p_name` after checking `content_read`, or `content_read_published` for live reads of a public collection.';

grant execute on function app_private.readable_collection(text, boolean) to ":DB_ROLE_USER";


create or replace function app_private.indexed_field(p_collection_id uuid, p_key text) returns app_private.index_field
language plpgsql stable as $$
declare
  v_field app_private.index_field;
begin
  select * into v_field
  from app_private.index_field
  where collection_id = p_collection_id and key = p_key and retired_at is null;
  if not found then
    raise exception 'Field % is not indexed', p_key using errcode = 'BL013';
  end if;
  return v_field;
end;
$$;

comment on function app_private.indexed_field(uuid, text) is 'The active indexed field `p_key`; raises `BL013` when the collection does not index it.';


create or replace function app_private.readable_tree(p_collection_id uuid, p_published boolean) returns app_public.collection
language plpgsql stable as $$
declare
  v_collection app_public.collection;
begin
  select * into v_collection from app_public.collection where id = p_collection_id;
  perform app_private.readable_collection(v_collection.name, p_published);
  if v_collection.parent_field is null then
    raise exception 'Items of collection % form no tree', v_collection.name using errcode = 'BL013';
  end if;
  return v_collection;
end;
$$;

comment on function app_private.readable_tree(uuid, boolean) is 'The collection `p_collection_id` after the read check; raises `BL013` when it is no tree.';


create or replace function app_private.collection_time_column(p_collection app_public.collection, p_key text) returns text
language plpgsql immutable as $$
begin
  if p_key = '$publishedAt' and not p_collection.publishable then
    raise exception 'Items of collection % are not published', p_collection.name using errcode = 'BL013';
  end if;
  return case p_key
    when '$createdAt' then 'created_at'
    when '$updatedAt' then 'updated_at'
    when '$publishedAt' then 'published_at'
  end;
end;
$$;

comment on function app_private.collection_time_column(app_public.collection, text) is 'The item column of a system time key; raises `BL013` for `$publishedAt` in a collection without a publish flow.';


create or replace function app_private.collection_sort_path_column(p_live boolean) returns text
language sql immutable as $$
  select case when p_live then 'published_sort_path' else 'sort_path' end
$$;

comment on function app_private.collection_sort_path_column(boolean) is 'The draft or, with `p_live`, live sort path column.';


create or replace function app_private.collection_range_sql(p_alias text, p_live boolean, p_collection text, p_sort_path text) returns text
language sql immutable as $$
  select format('%I.collection_id = %s and ', p_alias, p_collection) || app_private.sort_path_range_sql(
    format('%I.%I', p_alias, app_private.collection_sort_path_column(p_live)), p_sort_path)
$$;

comment on function app_private.collection_range_sql(text, boolean, text, text) is 'SQL selecting items `p_alias` of `p_collection` at or below sort path `p_sort_path`, in the draft or with `p_live` the live tree; both are SQL expressions.';


-- Range over the tree index (100k items): 10k-item subtree page 0.4 ms, posts referencing it by date 17 ms.
create or replace function app_private.collection_subtree_sql(p_alias text, p_anchor jsonb, p_published boolean) returns text
language plpgsql stable as $$
declare
  v_anchor app_public.collection_item;
  v_collection app_public.collection;
  v_live boolean;
  v_sort text;
begin
  if not pg_input_is_valid(p_anchor #>> '{}', 'uuid') then
    raise exception 'Value % does not name an item', p_anchor using errcode = 'BL013';
  end if;
  select * into v_anchor from app_public.collection_item where id = (p_anchor #>> '{}')::uuid;
  if not found then
    return 'false';
  end if;
  v_collection := app_private.readable_tree(v_anchor.collection_id, p_published);
  v_live := p_published and v_collection.publishable;
  v_sort := case when v_live then v_anchor.published_sort_path else v_anchor.sort_path end;
  if v_sort is null then
    return 'false';
  end if;
  return app_private.collection_range_sql(p_alias, v_live, quote_literal(v_collection.id), quote_literal(v_sort));
end;
$$;

comment on function app_private.collection_subtree_sql(text, jsonb, boolean) is 'SQL selecting items `p_alias` at or below item `p_anchor`, in the draft or with `p_published` the live tree; `false` when the anchor is missing, deleted or not live. Raises when the collection is unreadable or no tree.';


create or replace function app_private.collection_subtrees_sql(p_alias text, p_anchors jsonb, p_published boolean) returns text
language plpgsql stable as $$
begin
  if jsonb_typeof(p_anchors) <> 'array' then
    return app_private.collection_subtree_sql(p_alias, p_anchors, p_published);
  end if;
  if jsonb_array_length(p_anchors) not between 1 and 50 then
    raise exception 'A subtree condition takes 1 to 50 items' using errcode = 'BL013';
  end if;
  return '(' || (
    select string_agg(app_private.collection_subtree_sql(p_alias, anchor, p_published), ' or ')
    from jsonb_array_elements(p_anchors) as anchor
  ) || ')';
end;
$$;

comment on function app_private.collection_subtrees_sql(text, jsonb, boolean) is 'SQL selecting items `p_alias` at or below item `p_anchors`, or below any of a list of up to 50; see `collection_subtree_sql`.';


create or replace function app_private.collection_within_split(
  p_field app_private.index_field,
  p_published boolean,
  p_condition jsonb,
  p_column text,
  out o_condition jsonb,
  out o_within text
)
language plpgsql stable as $$
begin
  o_condition := p_condition;
  if p_field.kind = 'uuid' and jsonb_typeof(p_condition) = 'object' and p_condition ? 'within' then
    o_within := format('%s = any (array(select s.id from app_public.collection_item s where %s))',
      p_column, app_private.collection_subtrees_sql('s', p_condition -> 'within', p_published));
    o_condition := p_condition - 'within';
  end if;
end;
$$;

comment on function app_private.collection_within_split(app_private.index_field, boolean, jsonb, text) is 'Takes `within` out of a reference condition: the rest of the condition and a test that `p_column` points at or below one of its items.';


create or replace function app_private.status_filter_sql(p_condition jsonb) returns text
language plpgsql stable as $$
declare
  v_condition jsonb := case jsonb_typeof(p_condition) when 'object' then p_condition
    else jsonb_build_object('eq', p_condition) end;
  v_statuses app_public.document_status[] := enum_range(null::app_public.document_status);
  v_op text;
  v_operand jsonb;
  v_named jsonb;
begin
  if v_condition = '{}' then
    raise exception 'Empty condition for field $status' using errcode = 'BL013';
  end if;
  for v_op, v_operand in select e.key, e.value from jsonb_each(v_condition) as e loop
    v_named := case
      when v_op in ('eq', 'ne') then jsonb_build_array(v_operand)
      when v_op in ('in', 'notIn') and jsonb_typeof(v_operand) = 'array' then v_operand
      else '[]'
    end;
    if v_named = '[]' or exists (
      select from jsonb_array_elements(v_named) as s
      where jsonb_typeof(s) <> 'string' or not pg_input_is_valid(s #>> '{}', 'app_public.document_status')
    ) then
      raise exception 'Field $status takes draft, published or changed, with a value, ne, in or notIn'
        using errcode = 'BL013';
    end if;
    v_statuses := array(
      select s from unnest(v_statuses) as s where (v_named ? s::text) = (v_op in ('eq', 'in'))
    );
  end loop;
  return case cardinality(v_statuses)
    when 0 then 'false'
    when 1 then format('(case when i.deleted_at is null then i.status end) = %L', v_statuses[1])
    else format('(case when i.deleted_at is null then i.status end) = any (%L)', v_statuses)
  end;
end;
$$;

comment on function app_private.status_filter_sql(jsonb) is 'A `$status` condition as a test over items `i`: the statuses it leaves, so `ne` and `notIn` walk `collection_item_live_status_idx` as `eq` and `in` do. The test is on the index''s expression, the status of an item that is not deleted. Raises `BL013` for a value that is no status and for any other condition.';


create or replace function app_private.collection_key_sql(
  p_collection app_public.collection,
  p_published boolean,
  p_key text,
  p_condition jsonb,
  p_join boolean,
  out o_join text,
  out o_test text
)
language plpgsql stable as $$
declare
  v_live boolean := p_published and p_collection.publishable;
  v_column text;
  v_field app_private.index_field;
  v_alias text;
begin
  if p_key = '$id' then
    o_test := app_private.filter_condition_sql(p_key, 'uuid', p_condition, 'i.id');
  elsif p_key in ('$createdAt', '$updatedAt', '$publishedAt') then
    v_column := 'i.' || app_private.collection_time_column(p_collection, p_key);
    o_test := app_private.filter_condition_sql(p_key, 'time', p_condition, v_column,
      case when p_key = '$publishedAt' then v_column || ' is null' end);
  elsif p_key = '$status' then
    if not p_collection.publishable then
      raise exception 'Items of collection % are not published', p_collection.name using errcode = 'BL013';
    end if;
    if p_published then
      raise exception 'Live items have no status to filter by' using errcode = 'BL013';
    end if;
    o_test := app_private.status_filter_sql(p_condition);
  elsif p_key in ('$within', '$notWithin') and p_collection.parent_field is not null then
    o_test := format(case when p_key = '$within' then '%s' else '(%s) is not true' end,
      app_private.collection_subtrees_sql('i', p_condition, p_published));
  elsif p_key = '$slugPath' and p_collection.slug_field is not null then
    v_column := case when v_live then 'i.published_slug_path' else 'i.slug_path' end;
    o_test := app_private.filter_condition_sql(p_key, 'path', p_condition, v_column, v_column || ' is null');
  else
    v_field := app_private.indexed_field(p_collection.id, p_key);
    v_alias := case when p_join or v_field.multiple then 'f' else 'v' end || v_field.id;
    if v_field.multiple then
      o_test := app_private.list_field_sql('app_private.collection_item_value', 'item_id = i.id', v_field,
        p_published, v_live, p_condition, v_alias);
      return;
    end if;
    o_test := (app_private.field_value_test(v_field, p_published, p_condition, v_alias)).o_test;
    if p_join then
      o_join := (app_private.value_sql('app_private.collection_item_value', 'item_id = i.id', v_field, v_live, v_alias, o_test)).o_join;
      o_test := null;
    else
      o_join := format(' left join app_private.collection_item_value %1$I on %1$I.item_id = i.id and %2$s',
        v_alias, app_private.value_row_sql(v_field, v_live, v_alias));
    end if;
  end if;
end;
$$;

comment on function app_private.collection_key_sql(app_public.collection, boolean, text, jsonb, boolean) is 'A join and a test over items `i` for one filter key: `$id`, an item timestamp, `$status` of a publishable collection''s drafts (one of its three statuses with a value, `ne`, `in` or `notIn`), `$within`/`$notWithin` and `$slugPath` in trees, or an indexed field. With `p_join` a single-valued field joins its value row with the test; without it the field left-joins its row (alias `v<field id>`, the same for every condition on it) and returns the test.';


create or replace function app_private.field_value_test(
  p_field app_private.index_field,
  p_published boolean,
  p_condition jsonb,
  p_alias text,
  out o_test text,
  out o_ops text[]
)
language plpgsql stable as $$
declare
  v_column text := format('%I.%I', p_alias, app_private.index_value_column(p_field.kind));
  v_split record := app_private.collection_within_split(p_field, p_published, p_condition, v_column);
begin
  o_test := app_private.filter_condition_sql(p_field.key, p_field.kind, v_split.o_condition, v_column,
    app_private.empty_index_row_sql(p_alias), v_split.o_within);
  o_ops := array(select t.op from app_private.filter_tests(p_field.key, p_field.kind, v_split.o_condition, v_column) as t)
    || case when v_split.o_within is not null then '{some}'::text[] else '{}' end;
end;
$$;

comment on function app_private.field_value_test(app_private.index_field, boolean, jsonb, text) is 'A condition on single-valued field `p_field` as a test on value row `p_alias`, with the kinds of its tests (see `filter_tests`).';


create or replace function app_private.list_field_sql(
  p_table text,
  p_owner text,
  p_field app_private.index_field,
  p_published boolean,
  p_live boolean,
  p_condition jsonb,
  p_alias text
) returns text
language plpgsql stable as $$
declare
  v_column text := format('%I.%I', p_alias, app_private.index_value_column(p_field.kind));
  v_split record := app_private.collection_within_split(p_field, p_published, p_condition, v_column);
  v_sql text;
begin
  select string_agg((app_private.value_sql(p_table, p_owner, p_field, p_live, p_alias, t.test, t.negated)).o_condition, ' and ')
  into v_sql
  from app_private.filter_list_tests(p_field.key, p_field.kind, v_split.o_condition, v_column, v_split.o_within) as t;
  return v_sql;
end;
$$;

comment on function app_private.list_field_sql(text, text, app_private.index_field, boolean, boolean, jsonb, text) is 'The `[not] exists` conditions of a condition on list field `p_field` over the draft or, with `p_live`, live rows of value table `p_table` whose owner matches `p_owner`.';


create or replace function app_private.collection_sort_pushdown(
  p_collection app_public.collection,
  p_published boolean,
  p_filter jsonb,
  p_sort text,
  out o_rest jsonb,
  out o_test text,
  out o_values boolean,
  out o_empties boolean
)
language plpgsql stable as $$
declare
  v_field app_private.index_field;
  v_negated jsonb := case when jsonb_typeof(p_filter -> '$not') = 'object' then p_filter -> '$not' end;
  v_part record;
begin
  o_rest := p_filter;
  o_values := true;
  o_empties := true;
  if p_sort like '$%' or jsonb_typeof(p_filter) is distinct from 'object' then
    return;
  end if;
  perform count(*) from app_private.filter_parts(p_filter);
  v_field := app_private.indexed_field(p_collection.id, p_sort);
  if p_filter ? p_sort then
    v_part := app_private.field_value_test(v_field, p_published, p_filter -> p_sort, 's');
    o_test := v_part.o_test;
    o_values := not 'empty' = any (v_part.o_ops);
    o_empties := not v_part.o_ops && '{some,exists,all}'::text[];
    o_rest := o_rest - p_sort;
  end if;
  if (select array_agg(k) from jsonb_object_keys(v_negated) as k) = array[p_sort] then
    v_part := app_private.field_value_test(v_field, p_published, v_negated -> p_sort, 's');
    if v_part.o_ops <@ '{some}'::text[] then
      o_test := concat_ws(' and ', o_test, format('not (%s)', v_part.o_test));
      o_rest := o_rest - '$not';
    end if;
  end if;
  o_rest := nullif(o_rest, '{}');
end;
$$;

comment on function app_private.collection_sort_pushdown(app_public.collection, boolean, jsonb, text) is 'Splits a filter of a page sorted by field `p_sort`: `o_test` holds its top-level condition on the field and a `$not` of only positive tests on it, as a test on value rows `s`; `o_values` and `o_empties` tell whether value or empty rows can match; `o_rest` is the filter left for the WHERE clause, null when nothing is left. Checks the whole filter first, so its limits hold before the split.';


create or replace function app_private.collection_items_from(
  p_collection app_public.collection,
  p_published boolean,
  p_filter jsonb,
  p_search text
) returns text
language plpgsql stable as $$
declare
  v_live boolean := p_published and p_collection.publishable;
  v_search text := '';
  v_joins text[] := '{}';
  v_branches integer[] := '{}';
  v_tests text[] := '{}';
  v_part record;
  v_key record;
begin
  if p_search is not null then
    v_search := format(
      ' join app_private.collection_item_search search on search.item_id = i.id and search.collection_id = %L and search.%I @@ app_private.prefix_search_query(%L)',
      p_collection.id, case when v_live then 'published_search_text' else 'search_text' end, p_search);
  end if;
  for v_part in select * from app_private.filter_parts(p_filter) loop
    v_key := app_private.collection_key_sql(p_collection, p_published, v_part.key, v_part.condition, v_part.branch = 0);
    if v_key.o_join is not null and v_key.o_join <> all (v_joins) then
      v_joins := v_joins || v_key.o_join;
    end if;
    if v_key.o_test is not null then
      v_branches := v_branches || v_part.branch;
      v_tests := v_tests || v_key.o_test;
    end if;
  end loop;
  return v_search || array_to_string(v_joins, '') || ' where ' || concat_ws(' and ',
    format('i.collection_id = %L', p_collection.id),
    case when v_live then 'i.published_data is not null' else 'i.deleted_at is null' end,
    app_private.filter_where_sql(v_branches, v_tests));
end;
$$;

comment on function app_private.collection_items_from(app_public.collection, boolean, jsonb, text) is 'Joins and WHERE clause over items `i` for a filter and search text, as `collection_items` documents them.';


-- Each arm walks its own index in order.
create or replace function app_private.collection_sort_arms(
  p_collection app_public.collection,
  p_published boolean,
  p_sort text,
  p_desc boolean,
  p_after uuid,
  p_test text,
  p_values boolean,
  p_empties boolean
) returns table (branch integer, conditions text, sort_value text, ordering text)
language plpgsql stable as $$
declare
  v_live boolean := p_published and p_collection.publishable;
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_compare text := case when p_desc then '<' else '>' end;
  v_field app_private.index_field := app_private.indexed_field(p_collection.id, p_sort);
  v_rows text := app_private.value_row_sql(v_field, v_live, 's');
  v_anchor_empty boolean;
  v_anchor text;
begin
  if v_field.multiple or v_field.kind = 'boolean' then
    raise exception 'Field % cannot be sorted by', p_sort using errcode = 'BL013';
  end if;
  sort_value := format('s.%I', app_private.index_value_column(v_field.kind));
  if p_after is not null then
    select num_nulls(v.text_value, v.num_value, v.time_value, v.bool_value, v.ref_value) = 5,
      format('(%L::%s, %L::uuid)', coalesce(v.text_value, v.num_value::text, v.time_value::text, v.ref_value::text),
        case v_field.kind when 'text' then 'text' when 'number' then 'double precision' when 'time' then 'timestamptz' else 'uuid' end,
        p_after)
    into v_anchor_empty, v_anchor
    from app_private.collection_item_value v
    where v.item_id = p_after and v.field_id = v_field.id
      and case when v_live then v.in_published else v.in_draft end;
    if not found or (not p_values and not v_anchor_empty) then
      raise exception 'Item % is not part of this listing', p_after using errcode = 'BL014';
    end if;
  end if;
  if p_values and (p_after is null or not v_anchor_empty or p_desc) then
    branch := 0;
    conditions := concat_ws(' and ', v_rows, sort_value || ' is not null', p_test,
      case when p_after is not null and not v_anchor_empty then format('(%s, s.item_id) %s %s', sort_value, v_compare, v_anchor) end);
    ordering := format('%1$s %2$s, s.item_id %2$s', sort_value, v_direction);
    return next;
  end if;
  if p_empties and (p_after is null or v_anchor_empty or not p_desc) then
    branch := 1;
    conditions := concat_ws(' and ', v_rows, app_private.empty_index_row_sql('s'),
      case when p_after is not null and v_anchor_empty then format('s.item_id %s %L', v_compare, p_after) end);
    ordering := format('s.item_id %s', v_direction);
    return next;
  end if;
end;
$$;

comment on function app_private.collection_sort_arms(app_public.collection, boolean, text, boolean, uuid, text, boolean, boolean) is 'The arms of a page sorted by field `p_sort` over value rows `s`: 0 for values (with `p_values`, narrowed by `p_test`), 1 for empty rows (with `p_empties`), each with its conditions including the cursor, its sort value and order. Raises `BL013` for an unsortable field and `BL014` for a cursor outside the listing.';


create or replace function app_private.collection_sort_sql(
  p_collection app_public.collection,
  p_published boolean,
  p_from text,
  p_sort text,
  p_desc boolean,
  p_after uuid,
  p_limit integer,
  p_offset integer,
  p_arms jsonb default null
) returns text
language plpgsql stable as $$
declare
  v_live boolean := p_published and p_collection.publishable;
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_compare text := case when p_desc then '<' else '>' end;
  v_order text;
  v_arm record;
  v_arms text[] := '{}';
begin
  if p_sort in ('$id', '$createdAt', '$updatedAt', '$publishedAt', '$order', '$tree') then
    if p_sort = '$order' and not p_collection.sortable then
      raise exception 'Items of this collection keep no manual order' using errcode = 'BL013';
    end if;
    if p_sort = '$tree' and p_collection.parent_field is null then
      raise exception 'Items of this collection form no tree' using errcode = 'BL013';
    end if;
    v_order := case
      when p_sort in ('$updatedAt', '$publishedAt') then '%1$I.' || app_private.collection_time_column(p_collection, p_sort)
      when p_sort = '$order' then case when v_live then '%1$I.published_order_index' else '%1$I.order_index' end
      when p_sort = '$tree' then case when v_live then '%1$I.published_sort_path' else '%1$I.sort_path' end
      else '%1$I.id'
    end;
    if p_sort = '$publishedAt' and not v_live then
      v_order := format('coalesce(%s, ''infinity'')', v_order);
    end if;
    return format(
      'select i.* from app_public.collection_item i%1$s and %2$s is not null%3$s order by %2$s %4$s, i.id %4$s limit %5$s offset %6$s',
      p_from, format(v_order, 'i'),
      case when p_after is null then '' else format(
        ' and (%1$s, i.id) %2$s (select %3$s, a.id from app_public.collection_item a where a.id = %4$L and a.collection_id = %5$L)',
        format(v_order, 'i'), v_compare, format(v_order, 'a'), p_after, p_collection.id) end,
      v_direction, p_limit, p_offset
    );
  end if;

  for v_arm in
    select * from jsonb_to_recordset(coalesce(p_arms, (
      select jsonb_agg(a) from app_private.collection_sort_arms(p_collection, p_published, p_sort, p_desc, p_after, null, true, true) as a
    ))) as a(branch integer, conditions text, sort_value text, ordering text)
  loop
    v_arms := v_arms || format(
      '(select %1$s as branch, %2$s as sort_value, s.item_id from app_private.collection_item_value s join app_public.collection_item i on i.id = s.item_id%3$s and %4$s order by %5$s limit %6$s)',
      v_arm.branch, v_arm.sort_value, p_from, v_arm.conditions, v_arm.ordering, p_limit + p_offset);
  end loop;
  if cardinality(v_arms) = 0 then
    return 'select i.* from app_public.collection_item i where false';
  end if;

  return format(
    'select i.* from (select page.branch, page.sort_value, page.item_id from (%1$s) as page order by page.branch %2$s, page.sort_value %2$s, page.item_id %2$s limit %3$s offset %4$s) as page join app_public.collection_item i on i.id = page.item_id order by page.branch %2$s, page.sort_value %2$s, page.item_id %2$s',
    array_to_string(v_arms, ' union all '), v_direction, p_limit, p_offset
  );
end;
$$;

comment on function app_private.collection_sort_sql(app_public.collection, boolean, text, text, boolean, uuid, integer, integer, jsonb) is 'Page query over `p_from` sorted by `p_sort`, continuing after item `p_after` or skipping `p_offset` items; field sorts read the arms of `collection_sort_arms` from `p_arms`, or build them without narrowing. Items without a value come last ascending, first descending.';


-- The planner underestimates filtered rows up to tenfold and sorts every match; this walks the arms in
-- index order (sorting off) with fenced lateral probes that stop early. 1M items, broad filter: 56 ms to 1.7 ms.
create or replace function app_private.collection_bounded_page(
  p_from text,
  p_desc boolean,
  p_limit integer,
  p_offset integer,
  p_arms jsonb,
  p_bounded boolean,
  out o_ids uuid[],
  out o_sparse boolean
)
language plpgsql stable set enable_sort = off as $$
declare
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_needed integer := p_limit + p_offset;
  v_bound integer := case when p_bounded then greatest(v_needed * 20, 1000) end;
  v_ids uuid[] := '{}';
  v_found uuid[];
  v_walk text;
  v_walked integer;
  v_arm record;
begin
  for v_arm in
    select * from jsonb_to_recordset(p_arms) as a(branch integer, conditions text, sort_value text, ordering text)
    order by case when p_desc then -a.branch else a.branch end
  loop
    v_walk := format('select s.item_id, %s as sort_value from app_private.collection_item_value s where %s order by %s%s',
      v_arm.sort_value, v_arm.conditions, v_arm.ordering, coalesce(' limit ' || v_bound, ''));
    execute format(
      'select coalesce(array_agg(page.item_id order by page.sort_value %1$s, page.item_id %1$s), ''{}''), %5$s from ('
      || 'select w.item_id, w.sort_value from (%2$s) w '
      || 'cross join lateral (select from app_public.collection_item i%3$s and i.id = w.item_id offset 0) as passes '
      || 'order by w.sort_value %1$s, w.item_id %1$s limit %4$s) page',
      v_direction, v_walk, p_from, v_needed - cardinality(v_ids),
      case when p_bounded then format('case when count(*) < %s then (select count(*) from (%s) w) end', v_needed - cardinality(v_ids), v_walk)
        else 'null::bigint' end
    ) into v_found, v_walked;
    v_ids := v_ids || v_found;
    exit when cardinality(v_ids) >= v_needed;
    if v_walked = v_bound then
      o_sparse := cardinality(v_found) * 300 < v_bound;
      return;
    end if;
  end loop;
  o_ids := v_ids;
end;
$$;

comment on function app_private.collection_bounded_page(text, boolean, integer, integer, jsonb, boolean) is 'The ids of a field-sorted page over `p_from` and the arms `p_arms` of `collection_sort_arms`; with `p_bounded` each arm examines only its first `(p_limit + p_offset) * 20` value rows (at least 1,000). `o_ids` is null when an arm stops there before the page is full; `o_sparse` then tells whether under one in 300 of those rows matched.';


-- Where the walk finds under one match in 300 rows, a page costs it a large share of the sort index, and the
-- planner keeps that walk: it prices a row of it far below a probe by item. 1M items, 1,170 matches: 490 ms to 13 ms.
create or replace function app_private.collection_matched_page(
  p_from text,
  p_desc boolean,
  p_limit integer,
  p_offset integer,
  p_arms jsonb
) returns uuid[]
language plpgsql stable as $$
declare
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_matches uuid[];
  v_rows text;
  v_ids uuid[];
begin
  execute format('select array(select i.id from app_public.collection_item i%s limit 2001)', p_from) into v_matches;
  if cardinality(v_matches) > 2000 then
    return null;
  end if;
  v_rows := (
    select string_agg(format(
      '(select %s as branch, %s as sort_value, s.item_id from unnest($1) as m(id) join app_private.collection_item_value s on s.item_id = m.id where %s)',
      a.branch, a.sort_value, a.conditions), ' union all ')
    from jsonb_to_recordset(p_arms) as a(branch integer, conditions text, sort_value text)
  );
  if v_rows is null then
    return '{}';
  end if;
  execute format(
    'select coalesce(array_agg(page.item_id order by page.branch %1$s, page.sort_value %1$s, page.item_id %1$s), ''{}'') from ('
    || 'select * from (%2$s) as matched order by matched.branch %1$s, matched.sort_value %1$s, matched.item_id %1$s limit %3$s) page',
    v_direction, v_rows, p_limit + p_offset
  ) into v_ids using v_matches;
  return v_ids;
end;
$$;

comment on function app_private.collection_matched_page(text, boolean, integer, integer, jsonb) is 'The ids of a field-sorted page over `p_from` and the arms `p_arms` of `collection_sort_arms`, from the matches themselves: up to 2,000 items of `p_from` with their value rows, sorted. Null when `p_from` matches more. For the filters `collection_bounded_page` reports as sparse.';


create or replace function app_private.collection_default_sort(p_collection app_public.collection) returns text
language sql immutable as $$
  select case
    when p_collection.parent_field is not null then '$tree'
    when p_collection.sortable then '$order'
    else '$id'
  end
$$;

comment on function app_private.collection_default_sort(app_public.collection) is 'Default sort: `$tree` in trees, `$order` in sortable collections, `$id` otherwise.';


create or replace function app_private.collection_read_problems(
  p_collection app_public.collection,
  p_published boolean,
  p_filter jsonb,
  p_sort text
) returns text[]
language plpgsql stable as $$
declare
  v_problems text[] := '{}';
  v_part record;
begin
  begin
    for v_part in select * from app_private.filter_parts(p_filter) loop
      begin
        perform app_private.collection_key_sql(p_collection, p_published, v_part.key, v_part.condition, v_part.branch = 0);
      exception when sqlstate 'BL013' then
        v_problems := v_problems || sqlerrm;
      end;
    end loop;
  exception when sqlstate 'BL013' then
    v_problems := v_problems || sqlerrm;
  end;
  if p_sort is not null then
    begin
      perform app_private.collection_sort_sql(p_collection, p_published, '', p_sort, false, null, 1, 0);
    exception when sqlstate 'BL013' then
      v_problems := v_problems || sqlerrm;
    end;
  end if;
  return v_problems;
end;
$$;

comment on function app_private.collection_read_problems(app_public.collection, boolean, jsonb, text) is 'Every `BL013` problem of a filter and sort: the shape of the filter, or each condition and the sort checked on their own.';


create or replace function app_public.collection_items(
  p_collection text,
  p_published boolean default false,
  p_filter jsonb default null,
  p_sort text default null,
  p_desc boolean default false,
  p_search text default null,
  p_after uuid default null,
  p_first integer default 50,
  p_offset integer default null
) returns setof app_public.collection_item
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off
rows 50 as $$
declare
  v_collection app_public.collection := app_private.readable_collection(p_collection, p_published);
  v_live boolean := p_published and v_collection.publishable;
  v_sort text := coalesce(p_sort, app_private.collection_default_sort(v_collection));
  v_limit integer := app_private.page_limit(p_first);
  v_offset integer := app_private.page_offset(p_after, p_offset);
  v_pushdown record;
  v_from text;
  v_arms jsonb;
  v_exact boolean;
  v_walk record;
  v_ids uuid[];
begin
  if p_search is not null and p_sort is null then
    return query execute format(
      'select i.* from (select i.id, ts_rank_cd(search.%1$I, app_private.prefix_search_query(%2$L)) as rank from app_public.collection_item i%3$s limit 5000) as ranked join app_public.collection_item i on i.id = ranked.id order by ranked.rank desc, ranked.id limit %4$s offset %5$s',
      case when v_live then 'published_search_text' else 'search_text' end,
      p_search,
      app_private.collection_items_from(v_collection, p_published, p_filter, p_search),
      v_limit, v_offset
    );
    return;
  end if;
  v_pushdown := app_private.collection_sort_pushdown(v_collection, p_published, p_filter, v_sort);
  v_from := app_private.collection_items_from(v_collection, p_published, v_pushdown.o_rest, p_search);
  if v_sort not like '$%' then
    v_arms := (
      select coalesce(jsonb_agg(a), '[]')
      from app_private.collection_sort_arms(v_collection, p_published, v_sort, p_desc, p_after,
        v_pushdown.o_test, v_pushdown.o_values, v_pushdown.o_empties) as a
    );
    v_exact := v_pushdown.o_rest is null and p_search is null;
    if v_exact or v_limit + v_offset <= 1000 then
      v_walk := app_private.collection_bounded_page(v_from, p_desc, v_limit, v_offset, v_arms, not v_exact);
      v_ids := case when v_walk.o_sparse
        then app_private.collection_matched_page(v_from, p_desc, v_limit, v_offset, v_arms)
        else v_walk.o_ids end;
      if v_ids is not null then
        return query
          select i.* from unnest(v_ids[v_offset + 1 : v_offset + v_limit]) with ordinality as page(id, n)
          join app_public.collection_item i on i.id = page.id
          order by page.n;
        return;
      end if;
    end if;
  end if;
  return query execute app_private.collection_sort_sql(
    v_collection, p_published, v_from, v_sort, p_desc, p_after, v_limit, v_offset, v_arms
  );
exception when sqlstate 'BL013' then
  perform app_private.refuse_read(sqlerrm, app_private.collection_read_problems(v_collection, p_published, p_filter, p_sort));
end;
$$;

comment on function app_public.collection_items(text, boolean, jsonb, text, boolean, text, uuid, integer, integer) is E'@behavior +queryField:resource:list -queryField:resource:connection -listPageArgs\nOne page of a collection''s draft items, or live items with `pPublished`. `pFilter` maps indexed fields, `$id`, `$createdAt`, `$updatedAt` and, in publishable collections, `$publishedAt` (when the live item last changed; never-published drafts have none) and `$status` (draft reads only: `draft`, `published` or `changed`) to a value or to a condition object: `eq`, `in` (up to 500 values), `gt`, `gte` and `lt`, `lte` test the same value; `ne` and `notIn` also match items without a value; `exists` tests for one, as `null` does for its absence; list fields match when one value fits, take `all` (every listed value present) and match `ne`/`notIn` when no value does; reference fields take `within` (an item or up to 50, and the items below them). `$or` (2 to 8 objects) and `$not` combine conditions one level deep, at most 16 in all; `$not` matches exactly the items its conditions do not. Trees add `$within` and `$notWithin` (an item or a list) and, with a slug field, `$slugPath` (e.g. `travel/islands`, slashes around it ignored). `pSort` takes an indexed single-valued field, `$id`, `$createdAt`, `$updatedAt`, `$publishedAt` (publishable collections; never-published drafts last ascending), `$order` (default when sortable) or `$tree` (depth-first, default for trees); `pAfter` continues after that item, `pOffset` instead skips up to 10,000 items. `pSearch` without a sort ranks the first 5,000 matches by relevance. At most 500 items per page.';


create or replace function app_public.collection_items_count(
  p_collection text,
  p_published boolean default false,
  p_filter jsonb default null,
  p_search text default null,
  p_cap integer default 10000
) returns integer
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off as $$
declare
  v_collection app_public.collection := app_private.readable_collection(p_collection, p_published);
begin
  return app_private.capped_count(
    ' from app_public.collection_item i' || app_private.collection_items_from(v_collection, p_published, p_filter, p_search),
    p_cap
  );
exception when sqlstate 'BL013' then
  perform app_private.refuse_read(sqlerrm, app_private.collection_read_problems(v_collection, p_published, p_filter, null));
end;
$$;

comment on function app_public.collection_items_count(text, boolean, jsonb, text, integer) is 'How many items `collectionItemsList` would match, counting up to `pCap` + 1; a result above `pCap` means "more than".';


create or replace function app_public.collection_item_count(p_collection app_public.collection) returns integer
language sql stable as $$
  select app_public.collection_items_count(p_collection.name, false, null, null, null)
$$;

comment on function app_public.collection_item_count(app_public.collection) is 'Draft item count up to 10,001; a result above 10,000 means "more than". Needs `content_read`.';

grant execute on function app_public.collection_item_count(app_public.collection) to ":DB_ROLE_USER";


create or replace function app_private.pick_keys(p_value jsonb, p_keys text[]) returns jsonb
language sql immutable as $$
  select p_value - array(select k from jsonb_object_keys(p_value) as k where k <> all (p_keys))
$$;

comment on function app_private.pick_keys(jsonb, text[]) is 'The object with only the given top-level keys.';

grant execute on function app_private.pick_keys(jsonb, text[]) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_draft_data(p_item app_public.collection_item, p_fields text[] default null) returns jsonb
language sql stable as $$
  select case when p_fields is null then p_item.data else app_private.pick_keys(p_item.data, p_fields) end
  where app_private.require_permission('content_read')
$$;

comment on function app_public.collection_item_draft_data(app_public.collection_item, text[]) is 'The draft data, with `pFields` only those top-level fields. Needs `content_read`.';

grant execute on function app_public.collection_item_draft_data(app_public.collection_item, text[]) to ":DB_ROLE_USER";


create or replace function app_public.deleted_collection_items(p_collection text)
returns setof app_public.collection_item
language sql stable as $$
  select i.*
  from app_public.collection_item i
  where i.collection_id = (select (app_private.readable_collection(p_collection, false)).id)
    and i.deleted_at is not null
  order by i.deleted_at desc, i.id desc
$$;

comment on function app_public.deleted_collection_items(text) is 'Deleted items of a collection, most recently deleted first, until purged. Needs `content_read`.';

grant execute on function app_public.deleted_collection_items(text) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_deleted_by_user(p_item app_public.collection_item)
returns app_public.user_profile
language sql stable as $$
  select up.* from app_public.user_profile up where up.id = p_item.deleted_by
$$;

comment on function app_public.collection_item_deleted_by_user(app_public.collection_item) is 'Who deleted the draft. Null while not deleted or once the user is gone.';

grant execute on function app_public.collection_item_deleted_by_user(app_public.collection_item) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_created_by_user(p_item app_public.collection_item)
returns app_public.user_profile
language sql stable as $$
  select up.* from app_public.user_profile up where up.id = p_item.created_by
$$;

comment on function app_public.collection_item_created_by_user(app_public.collection_item) is 'Who created the item; a machine client acting as itself appears with its own profile. Null once the user is gone.';

grant execute on function app_public.collection_item_created_by_user(app_public.collection_item) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_updated_by_user(p_item app_public.collection_item)
returns app_public.user_profile
language sql stable as $$
  select up.* from app_public.user_profile up where up.id = p_item.updated_by
$$;

comment on function app_public.collection_item_updated_by_user(app_public.collection_item) is 'Who last changed the item; a machine client acting as itself appears with its own profile. Null once the user is gone.';

grant execute on function app_public.collection_item_updated_by_user(app_public.collection_item) to ":DB_ROLE_USER";


create or replace function app_private.collection_title_field(p_collection_id uuid) returns text
language sql stable as $$
  select c.title_field
  from app_public.collection c
  where c.id = p_collection_id and app_private.require_permission('content_read')
$$;

comment on function app_private.collection_title_field(uuid) is 'The data key holding the titles of the collection''s items. Needs `content_read`.';

grant execute on function app_private.collection_title_field(uuid) to ":DB_ROLE_USER";


-- No FROM, so the planner inlines it and reads `data` of returned rows only; called with the whole row,
-- a by-id batch (a seq scan under RLS) detoasted every item: 250 ms for 18 usages among 28k items.
create or replace function app_public.collection_item_draft_title(p_item app_public.collection_item) returns text
language sql stable as $$
  select p_item.data ->> app_private.collection_title_field(p_item.collection_id)
$$;

comment on function app_public.collection_item_draft_title(app_public.collection_item) is 'The draft''s title field. Null when the draft has none. Needs `content_read`.';

grant execute on function app_public.collection_item_draft_title(app_public.collection_item) to ":DB_ROLE_USER";


-- Row-only, so the planner inlines it (a per-item collection lookup: 11 ms vs 0.8 ms per 500-item page).
create or replace function app_private.item_live_data(p_item app_public.collection_item, p_fields text[] default null) returns jsonb
language sql stable as $$
  select case
    when p_item.draft_is_live and p_item.deleted_at is not null then null
    when p_fields is not null then app_private.pick_keys(
      case when p_item.draft_is_live then p_item.data else p_item.published_data end, p_fields)
    when p_item.draft_is_live then p_item.data
    else p_item.published_data
  end
$$;

comment on function app_private.item_live_data(app_public.collection_item, text[]) is 'The live data of an item, without a permission check.';

grant execute on function app_private.item_live_data(app_public.collection_item, text[]) to ":DB_ROLE_USER";


-- Row level security already decided what a reader sees. A write returns its row without it, so only
-- a session that also writes pays for the lookup of public collections.
create or replace function app_public.collection_item_live_data(p_item app_public.collection_item, p_fields text[] default null) returns jsonb
language sql stable as $$
  select case
    when app_public.has_permission('content_read')
      or (app_public.has_permission('content_read_published') and (
        not app_public.has_permission('content_write')
        or p_item.collection_id = any (app_private.public_collection_ids(not p_item.draft_is_live))
      ))
    then app_private.item_live_data(p_item, p_fields)
  end
$$;

comment on function app_public.collection_item_live_data(app_public.collection_item, text[]) is 'The live data: the published data, or the draft without a publish flow; with `pFields` only those top-level fields. Null while nothing is live, and for a session that may not read the item.';

grant execute on function app_public.collection_item_live_data(app_public.collection_item, text[]) to ":DB_ROLE_USER";


create or replace function app_private.collection_path_ids(p_path ltree) returns uuid[]
language sql immutable parallel safe as $$
  select array(
    select replace(l.label, '_', '-')::uuid
    from unnest(string_to_array(p_path::text, '.')) with ordinality as l(label, position)
    order by l.position
  )
  where p_path is not null
$$;

comment on function app_private.collection_path_ids(ltree) is 'The item ids of a stored tree path, root first.';

grant execute on function app_private.collection_path_ids(ltree) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_tree_path(
  p_item app_public.collection_item,
  p_published boolean default false
) returns uuid[]
language sql stable as $$
  select case when p_published or app_private.require_permission('content_read') then
    app_private.collection_path_ids(
      case when p_published and not p_item.draft_is_live then p_item.published_path else p_item.path end
    )
  end
$$;

comment on function app_public.collection_item_tree_path(app_public.collection_item, boolean) is 'Ids from the root down to the item, in the draft tree (needs `content_read`) or with `pPublished` the live one, where an item with an offline live parent is a root. Null outside trees, for deleted items and while not live.';

grant execute on function app_public.collection_item_tree_path(app_public.collection_item, boolean) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_order_key(
  p_item app_public.collection_item,
  p_published boolean default false
) returns text
language sql stable as $$
  select case when p_published or app_private.require_permission('content_read') then
    case when p_published and not p_item.draft_is_live then p_item.published_order_index else p_item.order_index end
  end
$$;

comment on function app_public.collection_item_order_key(app_public.collection_item, boolean) is 'Fractional order key in a sortable collection; the draft one (needs `content_read`) or with `pPublished` the live one. Null outside sortable collections and while not live.';

grant execute on function app_public.collection_item_order_key(app_public.collection_item, boolean) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_slug_path(
  p_item app_public.collection_item,
  p_published boolean default false
) returns text
language sql stable as $$
  select case when p_published or app_private.require_permission('content_read') then
    case when p_published and not p_item.draft_is_live then p_item.published_slug_path else p_item.slug_path end
  end
$$;

comment on function app_public.collection_item_slug_path(app_public.collection_item, boolean) is 'Slugs from the root down to the item joined by `/`, unique per tree; in the draft tree (needs `content_read`) or with `pPublished` the live one. Null without a slug field, like `treePath`, when the item or an ancestor has no valid slug or another item holds the path, and below an item with an offline live parent.';

grant execute on function app_public.collection_item_slug_path(app_public.collection_item, boolean) to ":DB_ROLE_USER";
