create or replace function app_private.readable_collection(p_name text, p_published boolean) returns app_public.collection
language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  v_collection app_public.collection;
begin
  select * into v_collection from app_public.collection where name = p_name;
  if not found then
    raise exception 'Collection % does not exist', p_name using errcode = 'P0002';
  end if;
  if p_published and v_collection.public_read and not app_public.has_permission('content_read') then
    perform app_private.assert_permission('content_read_published');
  else
    perform app_private.assert_permission('content_read');
  end if;
  return v_collection;
end;
$$;

comment on function app_private.readable_collection(text, boolean) is 'The collection named `p_name`, once the session may read its drafts (`content_read`) or, for live items of a public collection, its live data (`content_read_published`).';

grant execute on function app_private.readable_collection(text, boolean) to ":DB_ROLE_USER";


create or replace function app_private.indexed_field(p_collection_id uuid, p_key text) returns app_private.collection_field
language plpgsql stable as $$
declare
  v_field app_private.collection_field;
begin
  select * into v_field
  from app_private.collection_field
  where collection_id = p_collection_id and key = p_key and retired_at is null;
  if not found then
    raise exception 'Field % is not indexed', p_key using errcode = 'BL013';
  end if;
  return v_field;
end;
$$;

comment on function app_private.indexed_field(uuid, text) is 'The active indexed field `p_key` of a collection; raises for a field the collection does not index.';


create or replace function app_private.collection_value_column(p_kind text) returns text
language sql immutable parallel safe as $$
  select case p_kind
    when 'text' then 'text_value'
    when 'number' then 'num_value'
    when 'time' then 'time_value'
    when 'boolean' then 'bool_value'
    when 'uuid' then 'ref_value'
  end
$$;

comment on function app_private.collection_value_column(text) is 'The value-index column holding values of a field kind.';


create or replace function app_private.collection_empty_value_sql(p_alias text) returns text
language sql immutable parallel safe as $$
  select format('num_nulls(%1$I.text_value, %1$I.num_value, %1$I.time_value, %1$I.bool_value, %1$I.ref_value) = 5', p_alias)
$$;

comment on function app_private.collection_empty_value_sql(text) is 'SQL testing that the value row `p_alias` is the empty row a single-valued field writes without a value, worded like the predicate of `collection_item_value_empty_idx` so queries can use that index.';


create or replace function app_private.collection_value_literal(p_key text, p_kind text, p_value jsonb) returns text
language plpgsql stable as $$
declare
  v_value text;
begin
  select coalesce(typed.text_value, typed.num_value::text, typed.time_value::text, typed.bool_value::text, typed.ref_value::text)
  into v_value
  from app_private.collection_typed_value(p_kind, p_value) as typed;
  if v_value is null then
    raise exception 'Value % does not fit field %', p_value, p_key using errcode = 'BL013';
  end if;
  return quote_literal(v_value);
end;
$$;

comment on function app_private.collection_value_literal(text, text, jsonb) is 'A JSON filter value as a SQL literal for its field''s value column, typed like indexed values; raises when the value does not fit the field''s kind.';


create or replace function app_private.collection_condition_sql(
  p_key text,
  p_kind text,
  p_condition jsonb,
  p_column text
) returns text
language plpgsql stable as $$
declare
  v_tests text[] := '{}';
  v_op text;
  v_operand jsonb;
begin
  if jsonb_typeof(p_condition) <> 'object' then
    return format('%s = %s', p_column, app_private.collection_value_literal(p_key, p_kind, p_condition));
  end if;
  for v_op, v_operand in select key, value from jsonb_each(p_condition) loop
    if v_op = 'in' and jsonb_typeof(v_operand) = 'array' and jsonb_array_length(v_operand) between 1 and 500 then
      v_tests := v_tests || format('%s in (%s)', p_column, (
        select string_agg(app_private.collection_value_literal(p_key, p_kind, element), ', ')
        from jsonb_array_elements(v_operand) as element
      ));
    elsif v_op in ('eq', 'gt', 'gte', 'lt', 'lte') and (v_op = 'eq' or p_kind <> 'boolean') then
      v_tests := v_tests || format('%s %s %s', p_column,
        case v_op when 'eq' then '=' when 'gt' then '>' when 'gte' then '>=' when 'lt' then '<' else '<=' end,
        app_private.collection_value_literal(p_key, p_kind, v_operand));
    else
      raise exception 'Condition % does not apply to field %', v_op, p_key using errcode = 'BL013';
    end if;
  end loop;
  if cardinality(v_tests) = 0 then
    raise exception 'Empty condition for field %', p_key using errcode = 'BL013';
  end if;
  return array_to_string(v_tests, ' and ');
end;
$$;

comment on function app_private.collection_condition_sql(text, text, jsonb, text) is 'SQL for one filter condition of the field `p_key` of kind `p_kind` on the column expression `p_column`: a plain value means equality, an object combines `eq`, `in`, `gt`, `gte`, `lt` and `lte` (booleans take `eq` only).';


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

comment on function app_private.readable_tree(uuid, boolean) is 'The collection `p_collection_id`, once the session may read it, draft or with `p_published` live. Raises when its items form no tree.';


create or replace function app_private.collection_sort_path_column(p_live boolean) returns text
language sql immutable as $$
  select case when p_live then 'published_sort_path' else 'sort_path' end
$$;

comment on function app_private.collection_sort_path_column(boolean) is 'The column holding the depth-first sort path of the live tree, or with `p_live` off the draft tree.';


create or replace function app_private.collection_range_sql(p_alias text, p_live boolean, p_collection text, p_sort_path text) returns text
language sql immutable as $$
  select format('%1$I.collection_id = %2$s and %1$I.%3$I >= %4$s and %1$I.%3$I < %4$s || ''0''',
    p_alias, p_collection, app_private.collection_sort_path_column(p_live), p_sort_path)
$$;

comment on function app_private.collection_range_sql(text, boolean, text, text) is 'SQL selecting, over items `p_alias`, the items of the collection `p_collection` from the sort path `p_sort_path` down, an item and every item below it in the draft or with `p_live` the live tree; both are SQL expressions.';


-- The range reads the tree index: at 100k items a page of a 10k-item subtree takes
-- 0.4 ms, and a page of posts referencing it, sorted by date, 17 ms.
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

comment on function app_private.collection_subtree_sql(text, jsonb, boolean) is 'SQL selecting, over items `p_alias`, the item `p_anchor` and every item below it as a range of the depth-first order, in the draft tree or with `p_published` the live one; `false` when the anchor is missing, deleted or not live. Raises when the session may not read the anchor''s collection or it is no tree.';


-- Single-valued fields join their value row, so the planner may drive the scan
-- from the value index; multi-valued fields test with exists to avoid duplicates.
create or replace function app_private.collection_value_sql(
  p_field app_private.collection_field,
  p_live boolean,
  p_test text,
  out o_join text,
  out o_condition text
)
language sql immutable as $$
  select
    case when not p_field.multiple then format(
      ' join app_private.collection_item_value %1$I on %1$I.item_id = i.id and %2$s', v.alias, v.test) end,
    case when p_field.multiple then format(
      'exists (select 1 from app_private.collection_item_value %1$I where %1$I.item_id = i.id and %2$s)', v.alias, v.test) end
  from (
    select 'f' || p_field.id as alias,
      format('%1$I.field_id = %2$s and %1$I.%3$I and %4$s',
        'f' || p_field.id, p_field.id, case when p_live then 'in_published' else 'in_draft' end, p_test) as test
  ) v
$$;

comment on function app_private.collection_value_sql(app_private.collection_field, boolean, text) is 'SQL testing, over items `i`, the draft or with `p_live` the live values of the indexed field `p_field` with `p_test` on its value row `f<field id>`: a join for single-valued fields, otherwise an `exists` condition, the other one null.';


create or replace function app_private.collection_items_from(
  p_collection app_public.collection,
  p_published boolean,
  p_filter jsonb,
  p_search text,
  p_sort text default null
) returns text
language plpgsql stable as $$
declare
  v_live boolean := p_published and p_collection.publishable;
  v_joins text := '';
  v_conditions text[] := array[
    format('i.collection_id = %L', p_collection.id),
    case when v_live then 'i.published_data is not null' else 'i.deleted_at is null' end
  ];
  v_key text;
  v_condition jsonb;
  v_field app_private.collection_field;
  v_alias text;
  v_value record;
begin
  if p_search is not null then
    v_joins := format(
      ' join app_private.collection_item_search search on search.item_id = i.id and search.collection_id = %L and search.%I @@ app_private.prefix_search_query(%L)',
      p_collection.id, case when v_live then 'published_search_text' else 'search_text' end, p_search);
  end if;
  if p_filter is not null
     and (jsonb_typeof(p_filter) <> 'object' or (select count(*) from jsonb_object_keys(p_filter)) > 8) then
    raise exception 'A filter is an object of at most 8 fields' using errcode = 'BL013';
  end if;
  for v_key, v_condition in
    select key, value from jsonb_each(coalesce(p_filter, '{}')) where key is distinct from p_sort or key like '$%'
  loop
    if v_key = '$id' then
      v_conditions := v_conditions || app_private.collection_condition_sql(v_key, 'uuid', v_condition, 'i.id');
      continue;
    end if;
    if v_key in ('$within', '$notWithin') and p_collection.parent_field is not null then
      v_conditions := v_conditions || format(
        case when v_key = '$within' then '%s' else 'not (%s)' end,
        app_private.collection_subtree_sql('i', v_condition, p_published));
      continue;
    end if;
    if v_key = '$slugPath' and p_collection.slug_field is not null then
      v_conditions := v_conditions || app_private.collection_condition_sql(
        v_key, 'text', v_condition, case when v_live then 'i.published_slug_path' else 'i.slug_path' end);
      continue;
    end if;
    v_field := app_private.indexed_field(p_collection.id, v_key);
    v_alias := 'f' || v_field.id;
    v_value := app_private.collection_value_sql(v_field, v_live, case
      when jsonb_typeof(v_condition) = 'null' and not v_field.multiple then app_private.collection_empty_value_sql(v_alias)
      when v_field.kind = 'uuid' and jsonb_typeof(v_condition) = 'object' and v_condition - 'within' = '{}' then format(
        '%I.ref_value in (select s.id from app_public.collection_item s where %s)',
        v_alias, app_private.collection_subtree_sql('s', v_condition -> 'within', p_published))
      else app_private.collection_condition_sql(
        v_field.key, v_field.kind, v_condition, format('%I.%I', v_alias, app_private.collection_value_column(v_field.kind)))
    end);
    v_joins := v_joins || coalesce(v_value.o_join, '');
    v_conditions := v_conditions || v_value.o_condition;
  end loop;
  v_conditions := array_remove(v_conditions, null);
  return v_joins || ' where ' || array_to_string(v_conditions, ' and ');
end;
$$;

comment on function app_private.collection_items_from(app_public.collection, boolean, jsonb, text, text) is 'The joins and WHERE clause, over items `i`, selecting one collection''s draft or live items that match a filter and search text. The filter key `$id` matches item ids, `$within` an item of a tree collection and the items below it, `$notWithin` every other item, `$slugPath` slug paths, `null` items without a value in a single-valued field, and `{"within": id}` on a reference field the items referencing that item or one below it; the condition on the indexed sort field `p_sort` is left to the sort query.';


-- Field sorts walk the value index: values first, then the empty rows of items
-- without one (reversed when descending), each arm limited on its own index.
create or replace function app_private.collection_sort_sql(
  p_collection app_public.collection,
  p_live boolean,
  p_from text,
  p_sort text,
  p_desc boolean,
  p_after uuid,
  p_limit integer,
  p_sort_condition jsonb
) returns text
language plpgsql stable as $$
declare
  v_direction text := case when p_desc then 'desc' else 'asc' end;
  v_compare text := case when p_desc then '<' else '>' end;
  v_flag text := case when p_live then 'in_published' else 'in_draft' end;
  v_column text;
  v_field app_private.collection_field;
  v_anchor_empty boolean;
  v_empty_only boolean := coalesce(jsonb_typeof(p_sort_condition) = 'null', false);
  v_arm text;
  v_arms text[] := '{}';
begin
  if p_sort in ('$id', '$createdAt', '$updatedAt', '$order', '$tree') then
    if p_sort = '$order' and not p_collection.sortable then
      raise exception 'Items of this collection keep no manual order' using errcode = 'BL013';
    end if;
    if p_sort = '$tree' and p_collection.parent_field is null then
      raise exception 'Items of this collection form no tree' using errcode = 'BL013';
    end if;
    v_column := case p_sort
      when '$updatedAt' then 'updated_at'
      when '$order' then case when p_live then 'published_order_index' else 'order_index' end
      when '$tree' then case when p_live then 'published_sort_path' else 'sort_path' end
      else 'id'
    end;
    return format(
      'select i.* from app_public.collection_item i%1$s and i.%2$I is not null%3$s order by i.%2$I %4$s, i.id %4$s limit %5$s',
      p_from, v_column,
      case when p_after is null then '' else format(
        ' and (i.%1$I, i.id) %2$s (select a.%1$I, a.id from app_public.collection_item a where a.id = %3$L and a.collection_id = %4$L)',
        v_column, v_compare, p_after, p_collection.id) end,
      v_direction, p_limit
    );
  end if;

  v_field := app_private.indexed_field(p_collection.id, p_sort);
  if v_field.multiple or v_field.kind = 'boolean' then
    raise exception 'Field % cannot be sorted by', p_sort using errcode = 'BL013';
  end if;
  v_column := app_private.collection_value_column(v_field.kind);

  if p_after is not null then
    select num_nulls(v.text_value, v.num_value, v.time_value, v.bool_value, v.ref_value) = 5
    into v_anchor_empty
    from app_private.collection_item_value v
    where v.item_id = p_after and v.field_id = v_field.id
      and case when p_live then v.in_published else v.in_draft end;
    if not found or (v_empty_only and not v_anchor_empty) then
      raise exception 'Item % is not part of this listing', p_after using errcode = 'BL014';
    end if;
  end if;

  if not v_empty_only and (p_after is null or not v_anchor_empty or p_desc) then
    v_arm := format(
      'select i as item, 0 as branch, s.%1$I as sort_value, s.item_id from app_private.collection_item_value s join app_public.collection_item i on i.id = s.item_id%2$s and s.field_id = %3$s and s.%4$I and s.%1$I is not null',
      v_column, p_from, v_field.id, v_flag);
    if p_sort_condition is not null then
      v_arm := v_arm || ' and ' || app_private.collection_condition_sql(
        v_field.key, v_field.kind, p_sort_condition, format('s.%I', v_column));
    end if;
    if p_after is not null and not v_anchor_empty then
      v_arm := v_arm || format(
        ' and (s.%1$I, s.item_id) %2$s (select a.%1$I, a.item_id from app_private.collection_item_value a where a.item_id = %3$L and a.field_id = %4$s and a.%5$I)',
        v_column, v_compare, p_after, v_field.id, v_flag);
    end if;
    v_arms := v_arms || format('(%s order by s.%I %s, s.item_id %s limit %s)', v_arm, v_column, v_direction, v_direction, p_limit);
  end if;

  if (p_sort_condition is null or v_empty_only) and (p_after is null or v_anchor_empty or not p_desc) then
    v_arm := format(
      'select i as item, 1 as branch, null as sort_value, s.item_id from app_private.collection_item_value s join app_public.collection_item i on i.id = s.item_id%1$s and s.field_id = %2$s and s.%3$I and %4$s',
      p_from, v_field.id, v_flag, app_private.collection_empty_value_sql('s'));
    if p_after is not null and v_anchor_empty then
      v_arm := v_arm || format(' and s.item_id %s %L', v_compare, p_after);
    end if;
    v_arms := v_arms || format('(%s order by s.item_id %s limit %s)', v_arm, v_direction, p_limit);
  end if;

  return format(
    'select (page.item).* from (%1$s) as page order by page.branch %2$s, page.sort_value %2$s, page.item_id %2$s limit %3$s',
    array_to_string(v_arms, ' union all '), v_direction, p_limit
  );
end;
$$;

comment on function app_private.collection_sort_sql(app_public.collection, boolean, text, text, boolean, uuid, integer, jsonb) is 'The page query, over the joins and WHERE clause `p_from`, for draft or with `p_live` live items sorted by `p_sort` (an indexed single-valued field or `$id`, `$createdAt`, `$updatedAt`, `$order`, `$tree`), continuing after the item `p_after`; `p_sort_condition` filters the sort field itself, `null` to items without a value. Ascending pages end with items that have no value; descending pages start with them.';


-- One value column holds every field, so a condition on the sort field alone is
-- estimated at a single row and the planner sorts every match; walking the ordered
-- index visits only matching rows (measured at 200k items: 168 ms against 0.3 ms).
create or replace function app_private.collection_page_in_index_order(p_sql text) returns setof app_public.collection_item
language plpgsql stable set enable_sort = off as $$
begin
  return query execute p_sql;
end;
$$;

comment on function app_private.collection_page_in_index_order(text) is 'Runs a page query whose only condition is on its sort field, steering the planner to the ordered index walk.';


create or replace function app_private.collection_default_sort(p_collection app_public.collection) returns text
language sql immutable as $$
  select case
    when p_collection.parent_field is not null then '$tree'
    when p_collection.sortable then '$order'
    else '$id'
  end
$$;

comment on function app_private.collection_default_sort(app_public.collection) is 'The order a read of the collection takes without a sort: tree order in trees, the manual order in sortable collections, creation order otherwise.';


create or replace function app_public.collection_items(
  p_collection text,
  p_published boolean default false,
  p_filter jsonb default null,
  p_sort text default null,
  p_desc boolean default false,
  p_search text default null,
  p_after uuid default null,
  p_first integer default 50
) returns setof app_public.collection_item
language plpgsql stable security definer set search_path = pg_catalog, public set jit = off
rows 50 as $$
declare
  v_collection app_public.collection := app_private.readable_collection(p_collection, p_published);
  v_live boolean := p_published and v_collection.publishable;
  v_sort text := coalesce(p_sort, app_private.collection_default_sort(v_collection));
  v_limit integer := least(greatest(coalesce(p_first, 50), 1), 500);
  v_page text;
begin
  if p_search is not null and p_sort is null then
    return query execute format(
      'select i.* from (select i.id, ts_rank_cd(search.%1$I, app_private.prefix_search_query(%2$L)) as rank from app_public.collection_item i%3$s limit 5000) as ranked join app_public.collection_item i on i.id = ranked.id order by ranked.rank desc, ranked.id limit %4$s',
      case when v_live then 'published_search_text' else 'search_text' end,
      p_search,
      app_private.collection_items_from(v_collection, p_published, p_filter, p_search),
      v_limit
    );
    return;
  end if;
  v_page := app_private.collection_sort_sql(
    v_collection, v_live,
    app_private.collection_items_from(v_collection, p_published, p_filter, p_search, v_sort),
    v_sort, p_desc, p_after, v_limit, p_filter -> v_sort
  );
  if p_search is null and v_sort not like '$%' and p_filter ? v_sort and p_filter - v_sort = '{}'::jsonb then
    return query select * from app_private.collection_page_in_index_order(v_page);
  else
    return query execute v_page;
  end if;
end;
$$;

comment on function app_public.collection_items(text, boolean, jsonb, text, boolean, text, uuid, integer) is E'@behavior +queryField:resource:list -queryField:resource:connection -listPageArgs\nOne page of a collection''s draft items, or live items with `pPublished` (the drafts, in a collection without a publish flow). `pFilter` maps indexed fields (and `$id`) to a value or to `eq`, `in` (up to 500 values), `gt`, `gte`, `lt`, `lte` conditions, reference fields also to `within`, an item of a tree collection together with the items below it, or single-valued fields to `null` for items without a value. In a tree collection `$within` keeps an item and the items below it, `$notWithin` every other item, and with a slug field `$slugPath` matches slug paths such as `travel/islands`. `pSort` names an indexed single-valued field or `$id`, `$createdAt`, `$updatedAt`, `$order` (the default for sortable collections) or `$tree`, every item right before the items below it (the default for tree collections); `pAfter` continues after that item of the collection. With `pSearch` and no sort, items come by relevance, ranked among the first 5,000 matches. At most 500 items per page.';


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
  v_count integer;
begin
  execute format(
    'select count(*) from (select 1 from app_public.collection_item i%s limit %s) as matches',
    app_private.collection_items_from(v_collection, p_published, p_filter, p_search),
    least(greatest(coalesce(p_cap, 10000), 1), 100000) + 1
  ) into v_count;
  return v_count;
end;
$$;

comment on function app_public.collection_items_count(text, boolean, jsonb, text, integer) is 'How many items `collectionItemsList` would match, counting up to `pCap` + 1 so a result above `pCap` reads as "more than".';


create or replace function app_public.collection_item_count(p_collection app_public.collection) returns integer
language sql stable as $$
  select app_public.collection_items_count(p_collection.name, false, null, null, null)
$$;

comment on function app_public.collection_item_count(app_public.collection) is 'How many draft items the collection holds, counting up to 10,000 + 1 so a larger result reads as "more than". Needs `content_read`.';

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

comment on function app_public.collection_item_draft_data(app_public.collection_item, text[]) is 'The item''s draft data, with `pFields` only those top-level fields. Needs `content_read`.';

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

comment on function app_public.deleted_collection_items(text) is 'The deleted items of a collection, most recently deleted first; they stay until the retention purge or a permanent delete removes them. Needs `content_read`.';

grant execute on function app_public.deleted_collection_items(text) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_deleted_by_user(p_item app_public.collection_item)
returns app_public.user_profile
language sql stable as $$
  select up.* from app_public.user_profile up where up.id = p_item.deleted_by
$$;

comment on function app_public.collection_item_deleted_by_user(app_public.collection_item) is 'Who deleted the draft. Null while it is not deleted, or when the user is gone.';

grant execute on function app_public.collection_item_deleted_by_user(app_public.collection_item) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_draft_title(p_item app_public.collection_item) returns text
language sql stable as $$
  select p_item.data ->> c.title_field
  from app_public.collection c
  where c.id = p_item.collection_id and app_private.require_permission('content_read')
$$;

comment on function app_public.collection_item_draft_title(app_public.collection_item) is 'The draft''s title field. Null when the draft has none. Needs `content_read`.';

grant execute on function app_public.collection_item_draft_title(app_public.collection_item) to ":DB_ROLE_USER";


-- Reads the row only, so the planner inlines it: a lookup of the collection
-- per item cost 11 ms per 500-item page against 0.8 ms.
create or replace function app_public.collection_item_live_data(p_item app_public.collection_item, p_fields text[] default null) returns jsonb
language sql stable as $$
  select case
    when p_item.draft_is_live and p_item.deleted_at is not null then null
    when p_fields is not null then app_private.pick_keys(
      case when p_item.draft_is_live then p_item.data else p_item.published_data end, p_fields)
    when p_item.draft_is_live then p_item.data
    else p_item.published_data
  end
$$;

comment on function app_public.collection_item_live_data(app_public.collection_item, text[]) is 'The item''s live data: what was published, or the draft in a collection without a publish flow, with `pFields` only those top-level fields. Null while nothing is live.';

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

comment on function app_public.collection_item_tree_path(app_public.collection_item, boolean) is 'The ids from the root of the draft tree (needs `content_read`), or with `pPublished` the live one, down to the item, the item last; an item whose live parent is offline is a live root. Null outside trees, for deleted items and while nothing is live.';

grant execute on function app_public.collection_item_tree_path(app_public.collection_item, boolean) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_slug_path(
  p_item app_public.collection_item,
  p_published boolean default false
) returns text
language sql stable as $$
  select case when p_published or app_private.require_permission('content_read') then
    case when p_published and not p_item.draft_is_live then p_item.published_slug_path else p_item.slug_path end
  end
$$;

comment on function app_public.collection_item_slug_path(app_public.collection_item, boolean) is 'The slugs from the root of the draft tree (needs `content_read`), or with `pPublished` the live one, down to the item, joined by `/` and unique among draft or live items. Null without a slug field, like `treePath`, when the item or one above it has no valid slug or another item holds the path, and below an item whose live parent is offline.';

grant execute on function app_public.collection_item_slug_path(app_public.collection_item, boolean) to ":DB_ROLE_USER";
