-- `jit = off`: JSONPath set functions push the estimate past the JIT threshold (500-node page: compile ~180 ms, run ~12 ms).
create or replace function app_private.document_search_vector(
  p_content jsonb,
  p_metadata jsonb
) returns tsvector
language sql stable parallel safe set jit = off as $$
  with recursive node(value) as (
    select root from jsonb_path_query(p_content, 'strict $.root[*]', '{}', true) as root
    union all
    select child
    from node, jsonb_path_query(node.value, 'strict $.children[*]', '{}', true) as child
  ),
  leaf as (
    select l
    from node
    join app_private.search_spec s
      on s.owner_kind = 'component' and s.owner_name = node.value ->> 'type'
    cross join lateral app_private.search_leaves(node.value -> 'props', s.entries) as l
    union all
    select l
    from app_private.search_spec s
    cross join lateral app_private.search_leaves(p_metadata -> 'fields', s.entries) as l
    where s.owner_kind = 'document' and s.owner_name = p_metadata ->> 'type'
  )
  select app_private.leaves_search_vector(array(select l from leaf))
$$;

comment on function app_private.document_search_vector(jsonb, jsonb) is 'Search vector of a document variant from its searchable node props and meta fields, per the synced search spec.';


-- Every writer of draft content sets content_hash; restores clear it.
create or replace function app_private.tg__document_variant_search_text() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if tg_op = 'UPDATE'
     and new.content_hash is not null
     and new.content_hash is not distinct from old.content_hash then
    return new;
  end if;
  perform app_private.lock_index_spec(p_shared => true);
  new.search_text := app_private.document_search_vector(new.current_content, new.current_metadata);
  return new;
end;
$$;

comment on function app_private.tg__document_variant_search_text() is 'Recomputes a variant''s search vector when its draft content or metadata changes.';


-- The share lock makes a concurrent meta write wait for, or win against, the batch's value rows;
-- `nowait` keeps the batch out of deadlocks with writers that lock several variants, and the worker retries it.
create or replace function app_private.reindex_documents_batch(p_after uuid, p_limit int, p_part text default null) returns uuid
language plpgsql volatile set jit = off as $$
declare
  v_ids uuid[];
begin
  select array_agg(id order by id) into v_ids
  from (
    select id from app_public.document_variant
    where p_after is null or id > p_after
    order by id
    limit p_limit
    for share nowait
  ) as batch;
  if v_ids is null then
    return null;
  end if;
  if p_part is distinct from 'meta' then
    update app_public.document_variant v
    set search_text = fresh.search_text
    from (
      select id, app_private.document_search_vector(current_content, current_metadata) as search_text
      from app_public.document_variant
      where id = any (v_ids)
    ) as fresh
    where v.id = fresh.id and v.search_text is distinct from fresh.search_text;
  end if;
  if p_part is distinct from 'search' then
    perform app_private.index_document_variants(v_ids, false);
    perform app_private.index_document_variants(v_ids, true);
  end if;
  return v_ids[cardinality(v_ids)];
end;
$$;

comment on function app_private.reindex_documents_batch(uuid, int, text) is 'Recomputes the search vectors (`p_part` `search`), the meta value rows (`meta`) or both (null) of the next `p_limit` variants after `p_after`, writing only changes. Returns the batch''s last id, or null when done.';
