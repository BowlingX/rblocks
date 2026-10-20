create or replace function app_private.assert_content_read(p_live boolean) returns void
language plpgsql stable as $$
begin
  if p_live and not app_public.has_permission('content_read') then
    perform app_private.assert_permission('content_read_published');
  else
    perform app_private.assert_permission('content_read');
  end if;
end;
$$;

comment on function app_private.assert_content_read(boolean) is 'Checks `content_read`, or `content_read_published` for reads of live content.';


create or replace function app_private.page_limit(p_first integer) returns integer
language sql immutable as $$
  select least(greatest(coalesce(p_first, 50), 1), 500)
$$;

comment on function app_private.page_limit(integer) is 'How many items a page reads: `p_first` within 1 to 500, 50 without.';


create or replace function app_private.capped_count(p_from text, p_cap integer) returns integer
language plpgsql stable as $$
declare
  v_count integer;
begin
  execute format('select count(*) from (select 1%s limit %s) as matches', p_from,
    least(greatest(coalesce(p_cap, 10000), 1), 100000) + 1) into v_count;
  return v_count;
end;
$$;

comment on function app_private.capped_count(text, integer) is 'How many rows the FROM clause `p_from` yields, counting up to `p_cap` (10,000 by default, at most 100,000) + 1.';


create or replace function app_private.page_offset(p_after uuid, p_offset integer) returns integer
language plpgsql immutable as $$
begin
  if p_offset is null then
    return 0;
  end if;
  if p_after is not null then
    raise exception 'Pass either after or offset' using errcode = 'BL013';
  end if;
  if p_offset not between 0 and 10000 then
    raise exception 'An offset is between 0 and 10,000' using errcode = 'BL013';
  end if;
  return p_offset;
end;
$$;

comment on function app_private.page_offset(uuid, integer) is 'How many items a page skips: 0 without `p_offset`; raises `BL013` outside 0 to 10,000 or together with a cursor.';


-- Casts apply to the guarded value: inlined with constants, a cast inside the guard would run at plan time.
create or replace function app_private.typed_index_value(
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
    (case when p_kind = 'number' and json_type = 'number' and pg_input_is_valid(raw, 'double precision')
      then raw end)::double precision,
    (case when p_kind = 'time' and json_type = 'string' and pg_input_is_valid(time_raw, 'timestamptz')
      then time_raw end)::timestamptz,
    case when p_kind = 'boolean' and json_type = 'boolean' then raw::boolean end,
    (case when p_kind = 'uuid' and json_type = 'string' and pg_input_is_valid(raw, 'uuid') then raw end)::uuid
  from (
    select jsonb_typeof(p_value) as json_type, p_value #>> '{}' as raw,
      case when p_value #>> '{}' ~ '^\d{4}-\d{2}-\d{2}$' then (p_value #>> '{}') || 'T00:00:00Z'
        else p_value #>> '{}' end as time_raw
  ) as value
$$;

comment on function app_private.typed_index_value(text, jsonb) is 'A JSON value typed for an index kind''s value column; all null when it does not fit. Text is cut to 512 characters, a plain date read as midnight UTC.';


create or replace function app_private.index_value_column(p_kind text) returns text
language sql immutable parallel safe as $$
  select case p_kind
    when 'text' then 'text_value'
    when 'number' then 'num_value'
    when 'time' then 'time_value'
    when 'boolean' then 'bool_value'
    when 'uuid' then 'ref_value'
  end
$$;

comment on function app_private.index_value_column(text) is 'Value column of an index kind.';


create or replace function app_private.empty_index_row_sql(p_alias text) returns text
language sql immutable parallel safe as $$
  select format('num_nulls(%1$I.text_value, %1$I.num_value, %1$I.time_value, %1$I.bool_value, %1$I.ref_value) = 5', p_alias)
$$;

comment on function app_private.empty_index_row_sql(text) is 'SQL testing that value row `p_alias` is an empty row, worded like the partial indexes on empty rows.';


create or replace function app_private.filter_value_literal(p_key text, p_kind text, p_value jsonb) returns text
language plpgsql stable as $$
declare
  v_value text;
begin
  if p_kind = 'path' then
    v_value := case when jsonb_typeof(p_value) = 'string' then trim(both '/' from p_value #>> '{}') end;
  else
    select coalesce(typed.text_value, typed.num_value::text, typed.time_value::text, typed.bool_value::text, typed.ref_value::text)
    into v_value
    from app_private.typed_index_value(p_kind, p_value) as typed;
  end if;
  if v_value is null then
    raise exception 'Value % does not fit field %', p_value, p_key using errcode = 'BL013';
  end if;
  return quote_literal(v_value);
end;
$$;

comment on function app_private.filter_value_literal(text, text, jsonb) is 'A JSON filter value as a SQL literal for its kind''s value column, or a whole slug path without slashes around it for kind `path`; raises `BL013` when it does not fit.';


create or replace function app_private.filter_value_literals(p_key text, p_kind text, p_op text, p_values jsonb) returns text[]
language plpgsql stable as $$
begin
  if jsonb_typeof(p_values) <> 'array' or jsonb_array_length(p_values) not between 1 and 500 then
    raise exception 'Condition % of field % takes 1 to 500 values', p_op, p_key using errcode = 'BL013';
  end if;
  return array(
    select app_private.filter_value_literal(p_key, p_kind, element)
    from jsonb_array_elements(p_values) as element
  );
end;
$$;

comment on function app_private.filter_value_literals(text, text, text, jsonb) is 'The values of an `in`, `notIn` or `all` condition as SQL literals; raises `BL013` unless it lists 1 to 500 fitting values.';


create or replace function app_private.filter_tests(p_key text, p_kind text, p_condition jsonb, p_column text)
returns table (op text, test text)
language plpgsql stable as $$
declare
  v_condition jsonb := case jsonb_typeof(p_condition)
    when 'object' then p_condition
    when 'null' then '{"exists": false}'
    else jsonb_build_object('eq', p_condition)
  end;
  v_op text;
  v_operand jsonb;
begin
  for v_op, v_operand in select e.key, e.value from jsonb_each(v_condition) as e loop
    if v_op in ('eq', 'ne', 'gt', 'gte', 'lt', 'lte') and (v_op in ('eq', 'ne') or p_kind <> 'boolean') then
      return query select case when v_op = 'ne' then 'none' else 'some' end, format('%s %s %s', p_column,
        case v_op when 'gt' then '>' when 'gte' then '>=' when 'lt' then '<' when 'lte' then '<=' else '=' end,
        app_private.filter_value_literal(p_key, p_kind, v_operand));
    elsif v_op in ('in', 'notIn') then
      return query select case when v_op = 'in' then 'some' else 'none' end, format('%s in (%s)', p_column,
        array_to_string(app_private.filter_value_literals(p_key, p_kind, v_op, v_operand), ', '));
    elsif v_op = 'exists' and jsonb_typeof(v_operand) = 'boolean' then
      return query select case when v_operand = 'true' then 'exists' else 'empty' end, null::text;
    elsif v_op = 'all' then
      return query select 'all', format('%s = %s', p_column, literal)
        from unnest(app_private.filter_value_literals(p_key, p_kind, v_op, v_operand)) as literal;
    else
      raise exception 'Condition % does not apply to field %', v_op, p_key using errcode = 'BL013';
    end if;
  end loop;
end;
$$;

comment on function app_private.filter_tests(text, text, jsonb, text) is 'The tests of one filter condition on `p_column`: `some` for `eq`, `in` and ranges (the same value), `none` for `ne` and `notIn` (no value), `all` per value of `all`, `exists` and `empty`; a plain value means `eq`, `null` means `exists: false`. Raises `BL013` for unknown or misfit conditions.';


create or replace function app_private.filter_condition_sql(
  p_key text,
  p_kind text,
  p_condition jsonb,
  p_column text,
  p_empty text default null,
  p_positive text default null
) returns text
language plpgsql stable as $$
declare
  v_tests text[] := array_remove(array[p_positive], null);
  v_test record;
begin
  for v_test in select * from app_private.filter_tests(p_key, p_kind, p_condition, p_column) loop
    if v_test.op in ('exists', 'empty') and p_empty is null then
      raise exception 'Field % always has a value', p_key using errcode = 'BL013';
    end if;
    if v_test.op = 'all' then
      raise exception 'Condition all applies to list fields, not %', p_key using errcode = 'BL013';
    end if;
    v_tests := v_tests || case v_test.op
      when 'some' then v_test.test
      when 'none' then format('(%s) is not true', v_test.test)
      when 'exists' then format('not (%s)', p_empty)
      else p_empty
    end;
  end loop;
  if cardinality(v_tests) = 0 then
    raise exception 'Empty condition for field %', p_key using errcode = 'BL013';
  end if;
  return array_to_string(v_tests, ' and ');
end;
$$;

comment on function app_private.filter_condition_sql(text, text, jsonb, text, text, text) is 'SQL for one condition on a column holding at most one value: `ne` and `notIn` also match a missing value, `exists` and `null` test `p_empty` (BL013 without it, as the value is always there), `p_positive` adds a test on the same value.';


create or replace function app_private.filter_list_tests(
  p_key text,
  p_kind text,
  p_condition jsonb,
  p_column text,
  p_positive text default null
) returns table (negated boolean, test text)
language plpgsql stable as $$
declare
  v_some text[] := array_remove(array[p_positive], null);
  v_test record;
  v_rows integer := 0;
begin
  if jsonb_typeof(p_condition) = 'null' then
    raise exception 'List field % takes exists: false instead of null', p_key using errcode = 'BL013';
  end if;
  for v_test in select * from app_private.filter_tests(p_key, p_kind, p_condition, p_column) loop
    if v_test.op = 'some' then
      v_some := v_some || v_test.test;
    else
      negated := v_test.op in ('none', 'empty');
      test := coalesce(v_test.test, 'true');
      v_rows := v_rows + 1;
      return next;
    end if;
  end loop;
  if cardinality(v_some) > 0 then
    negated := false;
    test := array_to_string(v_some, ' and ');
    return next;
  elsif v_rows = 0 then
    raise exception 'Empty condition for field %', p_key using errcode = 'BL013';
  end if;
end;
$$;

comment on function app_private.filter_list_tests(text, text, jsonb, text, text) is 'Row tests of one condition on a list field, each meaning that some value row passes it or, when `negated`, that none does; together they all hold. Raises `BL013` for an empty condition.';


create or replace function app_private.filter_parts(p_filter jsonb)
returns table (branch integer, key text, condition jsonb)
language plpgsql stable as $$
declare
  v_object jsonb;
  v_index integer;
  v_key text;
  v_value jsonb;
  v_count integer := 0;
begin
  if p_filter is null then
    return;
  end if;
  for v_object, v_index in
    select p_filter, 0
    union all
    select b.value, b.n::integer
    from jsonb_array_elements(case when jsonb_typeof(p_filter -> '$or') = 'array' then p_filter -> '$or' end)
      with ordinality as b(value, n)
    union all
    select p_filter -> '$not', -1 where jsonb_typeof(p_filter) = 'object' and p_filter ? '$not'
  loop
    if jsonb_typeof(v_object) is distinct from 'object' or v_object = '{}'
       or (select count(*) from jsonb_object_keys(v_object)) > 8 then
      raise exception 'A filter is an object of 1 to 8 conditions' using errcode = 'BL013';
    end if;
    if v_index <> 0 and v_object ?| array['$or', '$not'] then
      raise exception '$or and $not take conditions, not further $or or $not' using errcode = 'BL013';
    end if;
    for v_key, v_value in select e.key, e.value from jsonb_each(v_object) as e loop
      continue when v_index = 0 and v_key in ('$or', '$not');
      v_count := v_count + 1;
      branch := v_index;
      key := v_key;
      condition := v_value;
      return next;
    end loop;
  end loop;
  if p_filter ? '$or' and (jsonb_typeof(p_filter -> '$or') <> 'array' or jsonb_array_length(p_filter -> '$or') not between 2 and 8) then
    raise exception '$or takes 2 to 8 filter objects' using errcode = 'BL013';
  end if;
  if v_count > 16 then
    raise exception 'A filter combines at most 16 conditions' using errcode = 'BL013';
  end if;
end;
$$;

comment on function app_private.filter_parts(jsonb) is 'The conditions of a filter by branch: 0 at the top level, 1 to 8 per `$or` object and -1 inside `$not`. Raises `BL013` unless every object holds 1 to 8 conditions, `$or` 2 to 8 objects, nothing nests deeper and at most 16 conditions are combined.';


create or replace function app_private.filter_where_sql(p_branches integer[], p_tests text[]) returns text
language sql immutable as $$
  select nullif(concat_ws(' and ',
    string_agg(g.tests, ' and ') filter (where g.branch = 0),
    '(' || string_agg(g.tests, ' or ' order by g.branch) filter (where g.branch > 0) || ')',
    string_agg(g.tests, ' and ') filter (where g.branch < 0) || ' is not true'
  ), '')
  from (
    select x.branch, '(' || string_agg(x.test, ' and ' order by x.n) || ')' as tests
    from unnest(p_branches, p_tests) with ordinality as x(branch, test, n)
    group by x.branch
  ) as g
$$;

comment on function app_private.filter_where_sql(integer[], text[]) is 'Combines the tests of `filter_parts` branches: the top-level tests all hold, one `$or` object holds, the `$not` tests do not all hold; null without tests.';


create or replace function app_private.refuse_read(p_raised text, p_problems text[]) returns void
language plpgsql as $$
begin
  raise exception '%', (
    select string_agg(problem, '; ' order by n)
    from (
      select p.problem, min(p.n) as n
      from unnest(case when p_raised = any (p_problems) then p_problems else p_raised || p_problems end)
        with ordinality as p(problem, n)
      group by p.problem
    ) as distinct_problems
  ) using errcode = 'BL013';
end;
$$;

comment on function app_private.refuse_read(text, text[]) is 'Refuses a read with `BL013`: every distinct problem of `p_problems` in order, after `p_raised` when they miss the one raised first, joined by `; `.';


create or replace function app_private.sort_path_range_sql(p_column text, p_sort_path text) returns text
language sql immutable as $$
  select format('%1$s >= %2$s and %1$s < %2$s || ''0''', p_column, p_sort_path)
$$;

comment on function app_private.sort_path_range_sql(text, text) is 'SQL selecting the rows whose sort path `p_column` lies at or below sort path `p_sort_path`; both are SQL expressions.';


create or replace function app_private.value_row_sql(
  p_field app_private.index_field,
  p_live boolean,
  p_alias text
) returns text
language sql immutable as $$
  select format('%1$I.field_id = %2$s and %1$I.%3$I', p_alias, p_field.id, case when p_live then 'in_published' else 'in_draft' end)
$$;

comment on function app_private.value_row_sql(app_private.index_field, boolean, text) is 'SQL selecting the draft or, with `p_live`, live value rows `p_alias` of `p_field`.';


-- Single-valued fields join so the planner can drive the scan from the value index.
create or replace function app_private.value_sql(
  p_table text,
  p_owner text,
  p_field app_private.index_field,
  p_live boolean,
  p_alias text,
  p_test text,
  p_negated boolean default false,
  out o_join text,
  out o_condition text
)
language sql immutable as $$
  select
    case when v.joins then format(
      ' join %4$s %1$I on %1$I.%5$s and %2$s and %3$s', p_alias, v.rows, p_test, p_table, p_owner) end,
    case when not v.joins then format(
      '%6$s (select 1 from %4$s %1$I where %1$I.%5$s and %2$s and %3$s)',
      p_alias, v.rows, p_test, p_table, p_owner, case when p_negated then 'not exists' else 'exists' end) end
  from (
    select app_private.value_row_sql(p_field, p_live, p_alias) as rows,
      not p_negated and not p_field.multiple as joins
  ) v
$$;

comment on function app_private.value_sql(text, text, app_private.index_field, boolean, text, text, boolean) is 'Join or `[not] exists` condition testing the draft or live rows `p_alias` of `p_field` in value table `p_table`, whose owner matches `p_owner` (e.g. `item_id = i.id`), with `p_test`; single-valued fields join unless `p_negated`. The other output is null.';
