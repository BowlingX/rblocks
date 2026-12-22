create or replace function app_private.write_variant_refs(
  p_variant uuid,
  p_kinds   app_public.reference_kind[],
  p_ids     uuid[]
) returns void as $$
begin
  perform app_private.lock_ref_targets(p_kinds, p_ids);

  with next as (
    select r.kind, r.asset_id, r.document_id, r.item_id
    from app_private.resolve_ref_targets(
      array_fill(p_variant, array[cardinality(p_kinds)]), p_kinds, p_ids
    ) r
  ),
  stale as (
    select r.id, r.in_published
    from app_public.content_ref r
    where r.variant_id = p_variant and r.in_draft
      and not exists (
        select 1 from next n
        where n.kind = r.kind
          and (n.asset_id, n.document_id, n.item_id) is not distinct from (r.asset_id, r.document_id, r.item_id)
      )
  ),
  gone as (
    delete from app_public.content_ref r
    using stale s where r.id = s.id and not s.in_published
  ),
  kept as (
    update app_public.content_ref r
    set in_draft = false
    from stale s where r.id = s.id and s.in_published
  )
  insert into app_public.content_ref (variant_id, kind, asset_id, document_id, item_id, in_draft)
  select p_variant, n.kind, n.asset_id, n.document_id, n.item_id, true
  from next n
  on conflict on constraint content_ref_unique
    do update set in_draft = true
    where not app_public.content_ref.in_draft;

  delete from app_private.stale_variant_refs where variant_id = p_variant;
end;
$$ language plpgsql volatile;

comment on function app_private.write_variant_refs(uuid, app_public.reference_kind[], uuid[]) is 'The write behind `sync_variant_refs`, without a permission check.';


create or replace function app_private.sync_variant_refs(
  p_variant uuid,
  p_kinds   app_public.reference_kind[],
  p_ids     uuid[]
) returns void as $$
begin
  perform app_private.assert_content_write();
  perform app_private.write_variant_refs(p_variant, p_kinds, p_ids);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.sync_variant_refs(uuid, app_public.reference_kind[], uuid[]) is 'Replaces the draft references of a variant with the given parallel kind and target arrays, writing only the difference. Requires `content_write`.';

grant execute on function app_private.sync_variant_refs(uuid, app_public.reference_kind[], uuid[]) to ":DB_ROLE_USER";


create or replace function app_private.mark_variant_refs_stale(p_variant uuid) returns void as $$
begin
  perform app_private.assert_content_write();
  insert into app_private.stale_variant_refs (variant_id) values (p_variant) on conflict do nothing;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.mark_variant_refs_stale(uuid) is 'Records that the draft references of a variant could not be written with its content. Requires `content_write`.';

grant execute on function app_private.mark_variant_refs_stale(uuid) to ":DB_ROLE_USER";


create or replace function app_private.publish_variant_refs(p_variant uuid)
returns void as $$
  delete from app_public.content_ref
  where variant_id = p_variant and not in_draft;

  update app_public.content_ref
  set in_published = true
  where variant_id = p_variant and in_draft and not in_published;
$$ language sql volatile;

comment on function app_private.publish_variant_refs(uuid) is 'Makes the published references of a variant equal to its draft references.';


create or replace function app_private.unpublish_variant_refs(p_variant uuid)
returns void as $$
  delete from app_public.content_ref
  where variant_id = p_variant and not in_draft;

  update app_public.content_ref
  set in_published = false
  where variant_id = p_variant and in_published;
$$ language sql volatile;

comment on function app_private.unpublish_variant_refs(uuid) is 'Drops the published references of a variant, keeping its draft references.';


create or replace function app_private.copy_draft_refs(p_from uuid, p_to uuid)
returns void as $$
  insert into app_public.content_ref (variant_id, kind, asset_id, document_id, item_id, in_draft)
  select p_to, r.kind, r.asset_id, r.document_id, r.item_id, true
  from app_public.content_ref r
  where r.variant_id = p_from and r.in_draft
  on conflict on constraint content_ref_unique do nothing;
$$ language sql volatile;

comment on function app_private.copy_draft_refs(uuid, uuid) is 'Gives a variant seeded from another variant''s content the draft references of that variant.';


create or replace function app_public.variants_publishing_assets(p_asset_ids uuid[])
returns setof app_public.document_variant as $$
  select v.*
  from app_public.document_variant v
  where exists (
    select 1 from app_public.content_ref r
    where r.variant_id = v.id and r.in_published and r.asset_id = any (p_asset_ids)
  )
$$ language sql stable;

comment on function app_public.variants_publishing_assets(uuid[]) is 'The variants whose published content places any of the given assets, each once. Works for callers that may not read the assets themselves, such as a cache invalidation client with `content_read_published`.';

grant execute on function app_public.variants_publishing_assets(uuid[]) to ":DB_ROLE_USER";
