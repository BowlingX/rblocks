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
    and app_private.order_key_integer_length(p_key) <= length(p_key)
    and p_key <> ('A' || repeat('0', 26))
    and (length(p_key) = app_private.order_key_integer_length(p_key) or right(p_key, 1) <> '0')
  )
$$;

comment on function app_private.is_order_key(text) is 'Whether `p_key` is a fractional order key the fractional-indexing package accepts: a head that sets the integer length, base-62 digits, and no trailing zero after the integer part. True for null.';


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

comment on function app_private.order_key_after(text) is 'The fractional order key directly after `p_key` with nothing in between, as `generateKeyBetween(p_key, null)` of the fractional-indexing package computes it (incrementing the integer part, rolling the head over); `a0` for null.';
