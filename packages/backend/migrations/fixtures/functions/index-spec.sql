-- Richtext takes a second, strict step: a lax `.**` returns every text twice.
create or replace function app_private.search_leaves(
  p_value jsonb,
  p_entries app_private.search_entry[]
) returns setof app_private.search_leaf
language sql immutable parallel safe as $$
  select entry.weight, leaf #>> '{}'
  from unnest(p_entries) as entry
  cross join lateral jsonb_path_query(p_value, entry.path, '{}', true) as found(root)
  cross join lateral jsonb_path_query(
    found.root,
    case when entry.richtext
      then 'strict $.** ? (@."type" == "text")."text"'::jsonpath
      else 'strict $'::jsonpath
    end,
    '{}',
    true
  ) as leaf
  where jsonb_typeof(leaf) in ('string', 'number')
$$;

comment on function app_private.search_leaves(jsonb, app_private.search_entry[]) is 'Text and number values the search entries select from a JSON value, with their entry''s weight; richtext entries yield their text nodes.';


create or replace aggregate app_private.tsvector_agg(tsvector) (
  sfunc = tsvector_concat,
  stype = tsvector,
  initcond = ''
);

comment on aggregate app_private.tsvector_agg(tsvector) is 'Concatenates search vectors, keeping each lexeme''s positions and weights.';


-- A tsvector holds at most 1 MB of lexemes, so the text of each weight is capped.
create or replace function app_private.leaves_search_vector(p_leaves app_private.search_leaf[]) returns tsvector
language sql immutable parallel safe as $$
  select coalesce(
    app_private.tsvector_agg(setweight(app_private.search_vector(text_by_weight.body), text_by_weight.weight)),
    ''
  )
  from (
    select leaf.weight, left(string_agg(leaf.body, ' '), 100000) as body
    from unnest(p_leaves) as leaf
    group by leaf.weight
  ) as text_by_weight
$$;

comment on function app_private.leaves_search_vector(app_private.search_leaf[]) is 'One weighted search vector from selected values; each weight''s text is capped at 100,000 characters.';


create or replace function app_private.lock_index_spec(p_shared boolean default false) returns void
language plpgsql volatile as $$
begin
  if p_shared then
    perform pg_advisory_xact_lock_shared(hashtext('app_private.sync_index_spec'));
  else
    perform pg_advisory_xact_lock(hashtext('app_private.sync_index_spec'));
  end if;
end;
$$;

comment on function app_private.lock_index_spec(boolean) is 'Transaction lock on the index spec: `sync_index_spec` holds it exclusively, writers share it before reading the spec, so no write indexes against fields a sync retires.';


create or replace function app_private.sync_index_spec(p_spec jsonb) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_revision text := p_spec ->> 'revision';
  v_changed integer;
  v_documents_changed boolean;
  v_fields_changed boolean;
begin
  perform app_private.assert_permission('schema_sync');
  perform app_private.lock_index_spec();
  p_spec := p_spec - 'revision';

  with incoming as (
    select owner.kind, entry.key as name, entry.value -> 'search' as search
    from (values ('component', 'components'), ('document', 'documents'), ('collection', 'collections'))
      as owner(kind, field)
    cross join lateral jsonb_each(p_spec -> owner.field) as entry
  ),
  removed as (
    delete from app_private.search_spec s
    where not exists (
      select 1 from incoming i where i.kind = s.owner_kind and i.name = s.owner_name
    )
    returning s.owner_kind
  ),
  upserted as (
    insert into app_private.search_spec as s (owner_kind, owner_name, entries)
    select i.kind, i.name, coalesce(entries.list, '{}')
    from incoming i
    cross join lateral (
      select array_agg(
        ((e ->> 'path')::jsonpath, (e ->> 'weight')::"char", (e ->> 'richtext')::boolean)::app_private.search_entry
        order by n
      )
      from jsonb_array_elements(i.search) with ordinality as t(e, n)
    ) as entries(list)
    on conflict (owner_kind, owner_name) do update
      set entries = excluded.entries, updated_at = now()
      where s.entries::text is distinct from excluded.entries::text
    returning s.owner_kind
  ),
  changed as (
    select owner_kind from removed
    union all
    select owner_kind from upserted
  )
  select count(*) filter (where owner_kind <> 'collection'), coalesce(bool_or(owner_kind <> 'collection'), false)
  into v_changed, v_documents_changed
  from changed;

  update app_private.index_field
  set retired_at = now()
  where document_type is not null and retired_at is null
    and not (coalesce(p_spec -> 'documents', '{}') ? document_type);
  v_fields_changed := found;
  v_fields_changed := coalesce((
    select bool_or(app_private.sync_index_fields(null, entry.key, entry.value -> 'values'))
    from jsonb_each(coalesce(p_spec -> 'documents', '{}')) as entry
  ), false) or v_fields_changed;

  if v_documents_changed then
    perform graphile_worker.add_job('reindexSearch', '{"part": "search"}'::json,
      queue_name := 'reindex', job_key := 'reindex-search:documents', job_key_mode := 'replace');
  end if;
  if v_fields_changed then
    perform graphile_worker.add_job('reindexSearch', '{"part": "meta"}'::json,
      queue_name := 'reindex', job_key := 'reindex-meta:documents', job_key_mode := 'replace');
  end if;
  v_changed := v_changed + v_fields_changed::integer + app_private.sync_collections(p_spec -> 'collections');
  perform app_private.record_site_schema(coalesce(v_revision, 'spec:' || md5(p_spec::text)));
  return v_changed;
end;
$$;

comment on function app_private.sync_index_spec(jsonb) is 'Stores the content index spec an app derives from its schemas: search specs of component types, document types and collections, the indexed meta fields of document types, and the collections with their indexed fields. Queues reindexes for what changed and returns how many types and collections changed. Records the spec''s `revision`, or `spec:` and the md5 of the spec without one, as the site schema revision. Needs `schema_sync`.';

grant execute on function app_private.sync_index_spec(jsonb) to ":DB_ROLE_USER";
