create or replace function app_private.sync_variant_refs(
  p_variant uuid,
  p_kinds   app_public.reference_kind[],
  p_ids     uuid[]
) returns void as $$
begin
  perform app_private.assert_content_write();

  -- The joins drop ids without a target row, so dangling content never fails a store.
  with next as (
    select distinct n.kind, a.id as asset_id, d.id as document_id
    from unnest(p_kinds, p_ids) n(kind, target_id)
    left join app_public.asset a on n.kind = 'asset' and a.id = n.target_id
    left join app_public.document d on n.kind <> 'asset' and d.id = n.target_id
    where a.id is not null or d.id is not null
  ),
  gone as (
    delete from app_public.document_variant_ref r
    where r.variant_id = p_variant and r.in_draft and not r.in_published
      and not exists (
        select 1 from next n
        where n.kind = r.kind
          and n.asset_id is not distinct from r.asset_id
          and n.document_id is not distinct from r.document_id
      )
  ),
  kept as (
    update app_public.document_variant_ref r
    set in_draft = false
    where r.variant_id = p_variant and r.in_draft and r.in_published
      and not exists (
        select 1 from next n
        where n.kind = r.kind
          and n.asset_id is not distinct from r.asset_id
          and n.document_id is not distinct from r.document_id
      )
  )
  insert into app_public.document_variant_ref (variant_id, kind, asset_id, document_id, in_draft)
  select p_variant, n.kind, n.asset_id, n.document_id, true
  from next n
  on conflict on constraint document_variant_ref_unique
    do update set in_draft = true
    where not app_public.document_variant_ref.in_draft;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.sync_variant_refs(uuid, app_public.reference_kind[], uuid[]) is 'Replaces the draft references of a variant with the given parallel kind and target arrays, writing only the difference. Requires `content_write`.';

grant execute on function app_private.sync_variant_refs(uuid, app_public.reference_kind[], uuid[]) to ":DB_ROLE_USER";


create or replace function app_private.publish_variant_refs(p_variant uuid)
returns void as $$
  delete from app_public.document_variant_ref
  where variant_id = p_variant and not in_draft;

  update app_public.document_variant_ref
  set in_published = true
  where variant_id = p_variant and in_draft and not in_published;
$$ language sql volatile;

comment on function app_private.publish_variant_refs(uuid) is 'Makes the published references of a variant equal to its draft references.';


create or replace function app_private.unpublish_variant_refs(p_variant uuid)
returns void as $$
  delete from app_public.document_variant_ref
  where variant_id = p_variant and not in_draft;

  update app_public.document_variant_ref
  set in_published = false
  where variant_id = p_variant and in_published;
$$ language sql volatile;

comment on function app_private.unpublish_variant_refs(uuid) is 'Drops the published references of a variant, keeping its draft references.';


create or replace function app_private.copy_draft_refs(p_from uuid, p_to uuid)
returns void as $$
  insert into app_public.document_variant_ref (variant_id, kind, asset_id, document_id, in_draft)
  select p_to, r.kind, r.asset_id, r.document_id, true
  from app_public.document_variant_ref r
  where r.variant_id = p_from and r.in_draft
  on conflict on constraint document_variant_ref_unique do nothing;
$$ language sql volatile;

comment on function app_private.copy_draft_refs(uuid, uuid) is 'Gives a variant seeded from another variant''s content the draft references of that variant.';


create or replace function app_public.variants_publishing_assets(p_asset_ids uuid[])
returns setof app_public.document_variant as $$
  select v.*
  from app_public.document_variant v
  where exists (
    select 1 from app_public.document_variant_ref r
    where r.variant_id = v.id and r.in_published and r.asset_id = any (p_asset_ids)
  )
$$ language sql stable;

comment on function app_public.variants_publishing_assets(uuid[]) is 'The variants whose published content places any of the given assets, each once. Works for callers that may not read the assets themselves, such as a cache invalidation client with `content_read_published`.';

grant execute on function app_public.variants_publishing_assets(uuid[]) to ":DB_ROLE_USER";
