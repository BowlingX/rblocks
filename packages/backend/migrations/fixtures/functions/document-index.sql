create or replace function app_private.document_type_fields(p_type text) returns app_private.index_field[]
language sql stable as $$
  select array(select f from app_private.index_field f where f.document_type = p_type and f.retired_at is null)
$$;

comment on function app_private.document_type_fields(text) is 'The active indexed meta fields of a document type.';


create or replace function app_private.index_document_variants(p_ids uuid[], p_live boolean) returns void
language plpgsql volatile set jit = off as $$
begin
  perform app_private.lock_index_spec(p_shared => true);
  with fresh as (
    select v.id as variant_id, r.field_id, r.text_value, r.num_value, r.time_value, r.bool_value, r.ref_value
    from app_public.document_variant v
    cross join lateral (
      select case when p_live then v.published_metadata else v.current_metadata end as meta
    ) as m
    cross join lateral (select app_private.document_type_fields(m.meta ->> 'type') as list offset 0) as f
    cross join lateral app_private.value_rows(f.list, m.meta -> 'fields') as r
    where v.id = any (p_ids)
  ),
  stale as (
    select dv.ctid as row_ref, dv.in_draft, dv.in_published
    from app_private.document_variant_value dv
    where dv.variant_id = any (p_ids)
      and case when p_live then dv.in_published else dv.in_draft end
      and not exists (
        select 1 from fresh f
        where f.variant_id = dv.variant_id and f.field_id = dv.field_id
          and (f.text_value, f.num_value, f.time_value, f.bool_value, f.ref_value)
            is not distinct from (dv.text_value, dv.num_value, dv.time_value, dv.bool_value, dv.ref_value)
      )
  ),
  dropped as (
    delete from app_private.document_variant_value dv
    using stale s
    where dv.ctid = s.row_ref and not (case when p_live then s.in_draft else s.in_published end)
  ),
  unflagged as (
    update app_private.document_variant_value dv
    set in_draft = dv.in_draft and p_live,
        in_published = dv.in_published and not p_live
    from stale s
    where dv.ctid = s.row_ref and (case when p_live then s.in_draft else s.in_published end)
  )
  insert into app_private.document_variant_value as dv
    (variant_id, field_id, text_value, num_value, time_value, bool_value, ref_value, in_draft, in_published)
  select f.variant_id, f.field_id, f.text_value, f.num_value, f.time_value, f.bool_value, f.ref_value, not p_live, p_live
  from fresh f
  where not exists (
    select 1 from app_private.document_variant_value o
    where o.variant_id = f.variant_id and o.field_id = f.field_id
      and (o.text_value, o.num_value, o.time_value, o.bool_value, o.ref_value)
        is not distinct from (f.text_value, f.num_value, f.time_value, f.bool_value, f.ref_value)
      and case when p_live then o.in_published else o.in_draft end
  )
  on conflict (variant_id, field_id, text_value, num_value, time_value, bool_value, ref_value)
  do update set
    in_draft = dv.in_draft or excluded.in_draft,
    in_published = dv.in_published or excluded.in_published;
end;
$$;

comment on function app_private.index_document_variants(uuid[], boolean) is 'Syncs the meta value index of the given variants with their draft or, with `p_live`, live meta, writing only changed rows.';


create or replace function app_private.tg__document_variant_values() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if tg_op = 'INSERT' or new.current_metadata is distinct from old.current_metadata then
    perform app_private.index_document_variants(array[new.id], false);
    perform pg_notify('document_meta:changed', json_build_object(
      'documentId', new.document_id, 'variantId', new.id, 'type', new.current_metadata ->> 'type'
    )::text);
  end if;
  if tg_op = 'INSERT' or new.published_metadata is distinct from old.published_metadata then
    perform app_private.index_document_variants(array[new.id], true);
  end if;
  return null;
end;
$$;

comment on function app_private.tg__document_variant_values() is 'Reindexes the meta values of a variant whose draft or live meta changed, and announces draft meta changes on `document_meta:changed`.';


create or replace function app_private.finish_document_reindex() returns void
language plpgsql volatile as $$
begin
  delete from app_private.index_field where document_type is not null and retired_at is not null;
  perform app_private.announce_cache_change('document_index:changed', 'reindex');
end;
$$;

comment on function app_private.finish_document_reindex() is 'Finishes a document reindex: deletes retired meta fields with their values and announces it on `document_index:changed`, recording it for `cache_changes_since`.';
