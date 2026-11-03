create or replace function app_private.order_key_integer_length(p_key text) returns integer
language sql immutable parallel safe as $$
  select case
    when ascii(p_key) between ascii('a') and ascii('z') then ascii(p_key) - ascii('a') + 2
    when ascii(p_key) between ascii('A') and ascii('Z') then ascii('Z') - ascii(p_key) + 2
  end
$$;

comment on function app_private.order_key_integer_length(text) is 'Length of a fractional order key''s integer part, given by its head character; null for an invalid head.';


create or replace function app_private.is_order_key(p_key text) returns boolean
language sql immutable parallel safe as $$
  select p_key is null or (
    p_key ~ '^[0-9A-Za-z]+$'
    and app_private.order_key_integer_length(p_key) is not null
    and app_private.order_key_integer_length(p_key) <= length(p_key)
    and p_key <> ('A' || repeat('0', 26))
    and (length(p_key) = app_private.order_key_integer_length(p_key) or right(p_key, 1) <> '0')
  )
$$;

comment on function app_private.is_order_key(text) is 'Whether `p_key` is a valid fractional-indexing order key. True for null.';


create or replace function app_private.order_key_after(p_key text) returns text
language plpgsql immutable parallel safe as $$
declare
  v_digits constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  v_head integer := ascii(p_key);
  v_integer text[];
  v_position integer;
begin
  if p_key is null then
    return 'a0';
  end if;
  if not app_private.is_order_key(p_key) then
    raise exception 'Invalid order key %', p_key using errcode = 'BL013';
  end if;
  v_integer := regexp_split_to_array(substr(p_key, 2, app_private.order_key_integer_length(p_key) - 1), '');
  for i in reverse cardinality(v_integer)..1 loop
    v_position := strpos(v_digits, v_integer[i]);
    if v_position < 62 then
      v_integer[i] := substr(v_digits, v_position + 1, 1);
      return chr(v_head) || array_to_string(v_integer, '');
    end if;
    v_integer[i] := '0';
  end loop;
  if v_head = ascii('Z') then
    return 'a0';
  end if;
  if v_head = ascii('z') then
    raise exception 'Order key % has no successor', p_key using errcode = 'BL013';
  end if;
  return chr(v_head + 1) || array_to_string(
    case when v_head + 1 > ascii('a') then v_integer || '0'::text else v_integer[:cardinality(v_integer) - 1] end,
    ''
  );
end;
$$;

comment on function app_private.order_key_after(text) is 'The order key right after `p_key`, as fractional-indexing''s `generateKeyBetween(p_key, null)` computes it; `a0` for null.';


create or replace function app_private.order_key_before(p_key text) returns text
language plpgsql immutable parallel safe as $$
declare
  v_digits constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  v_head integer := ascii(p_key);
  v_integer text;
  v_integer_digits text[];
  v_position integer;
begin
  if p_key is null then
    return 'a0';
  end if;
  if not app_private.is_order_key(p_key) then
    raise exception 'Invalid order key %', p_key using errcode = 'BL013';
  end if;
  v_integer := left(p_key, app_private.order_key_integer_length(p_key));
  if v_integer = 'A' || repeat('0', 26) then
    return v_integer || app_private.order_key_midpoint('', substr(p_key, length(v_integer) + 1));
  end if;
  if length(p_key) > length(v_integer) then
    return v_integer;
  end if;
  v_integer_digits := regexp_split_to_array(substr(v_integer, 2), '');
  for i in reverse cardinality(v_integer_digits)..1 loop
    v_position := strpos(v_digits, v_integer_digits[i]);
    if v_position > 1 then
      v_integer_digits[i] := substr(v_digits, v_position - 1, 1);
      return chr(v_head) || array_to_string(v_integer_digits, '');
    end if;
    v_integer_digits[i] := 'z';
  end loop;
  if v_head = ascii('a') then
    return 'Zz';
  end if;
  return chr(v_head - 1) || array_to_string(
    case when v_head - 1 < ascii('Z') then v_integer_digits || 'z'::text else v_integer_digits[:cardinality(v_integer_digits) - 1] end,
    ''
  );
end;
$$;

comment on function app_private.order_key_before(text) is 'The order key right before `p_key`, as fractional-indexing''s `generateKeyBetween(null, p_key)` computes it; `a0` for null.';


create or replace function app_private.order_key_midpoint(p_a text, p_b text) returns text
language plpgsql immutable parallel safe as $$
declare
  v_digits constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  v_common integer := 0;
  v_digit_a integer;
  v_digit_b integer;
begin
  if p_b is not null then
    while coalesce(nullif(substr(p_a, v_common + 1, 1), ''), '0') = substr(p_b, v_common + 1, 1) loop
      v_common := v_common + 1;
    end loop;
    if v_common > 0 then
      return left(p_b, v_common) || app_private.order_key_midpoint(substr(p_a, v_common + 1), substr(p_b, v_common + 1));
    end if;
  end if;
  v_digit_a := case when p_a = '' then 0 else strpos(v_digits, left(p_a, 1)) - 1 end;
  v_digit_b := case when p_b is null then 62 else strpos(v_digits, left(p_b, 1)) - 1 end;
  if v_digit_b - v_digit_a > 1 then
    return substr(v_digits, round((v_digit_a + v_digit_b) / 2.0)::integer + 1, 1);
  end if;
  if length(p_b) > 1 then
    return left(p_b, 1);
  end if;
  return substr(v_digits, v_digit_a + 1, 1) || app_private.order_key_midpoint(substr(p_a, 2), null);
end;
$$;

comment on function app_private.order_key_midpoint(text, text) is 'Fraction digits between the fraction parts `p_a` and `p_b` (null: no upper bound), as fractional-indexing''s `midpoint` computes them.';


create or replace function app_private.order_key_between(p_a text, p_b text) returns text
language plpgsql immutable parallel safe as $$
declare
  v_integer text := left(p_a, app_private.order_key_integer_length(p_a));
  v_next text;
begin
  if p_a is null then
    return app_private.order_key_before(p_b);
  end if;
  if p_b is null then
    return app_private.order_key_after(p_a);
  end if;
  if v_integer = left(p_b, app_private.order_key_integer_length(p_b)) then
    return v_integer || app_private.order_key_midpoint(substr(p_a, length(v_integer) + 1), substr(p_b, length(v_integer) + 1));
  end if;
  v_next := app_private.order_key_after(v_integer);
  if v_next collate "C" < p_b then
    return v_next;
  end if;
  return v_integer || app_private.order_key_midpoint(substr(p_a, length(v_integer) + 1), null);
end;
$$;

comment on function app_private.order_key_between(text, text) is 'The order key between `p_a` and a greater `p_b` (null: no bound on that side), as fractional-indexing''s `generateKeyBetween` computes it.';


create or replace function app_private.place_order_key(
  p_table regclass,
  p_scope_column text,
  p_scope uuid,
  p_key text default null,
  p_id uuid default null
) returns text
language plpgsql stable as $$
declare
  v_scope text := case when p_scope is null then format('%I is null', p_scope_column) else format('%I = $1', p_scope_column) end;
  v_held boolean;
  v_next text;
begin
  if p_key is null then
    execute format('select max(order_index collate "C") from %s where %s', p_table, v_scope)
      into v_next using p_scope;
    return app_private.order_key_after(v_next);
  end if;
  execute format(
    'select exists (select from %1$s where %2$s and order_index = $2 and id is distinct from $3),
       (select min(order_index collate "C") from %1$s where %2$s and order_index collate "C" > $2)',
    p_table, v_scope
  ) into v_held, v_next using p_scope, p_key, p_id;
  return case when v_held then app_private.order_key_between(p_key, v_next) else p_key end;
end;
$$;

comment on function app_private.place_order_key(regclass, text, uuid, text, uuid) is 'The order key of row `p_id` among the rows of `p_table` whose `p_scope_column` is `p_scope` (null matches null): `p_key`, or the key right after another row holding it; after the last row for a null key. Callers serialize placements in one scope.';
