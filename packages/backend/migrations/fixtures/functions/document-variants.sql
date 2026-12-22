create or replace function app_public.create_document_variant(
  p_document_id  uuid,
  p_display_name text,
  p_variant_id   uuid default null,
  p_start_at     timestamptz default null,
  p_end_at       timestamptz default null,
  p_order_index  text default null
) returns app_public.document_variant as $$
declare
  v_variant  app_public.document_variant;
  v_baseline app_public.document_variant;
  v_id       uuid := coalesce(p_variant_id, uuidv7());
begin
  perform app_private.assert_content_write();

  -- Lock the parent so a concurrent create/delete can't move the baseline
  -- between the guard below and the insert.
  perform 1 from app_public.document where id = p_document_id for no key update;

  -- Readers page variants by 100 and take that page as complete.
  if (select count(*) from app_public.document_variant where document_id = p_document_id) >= 100 then
    raise exception 'A document holds at most 100 variants' using errcode = 'BL018';
  end if;

  -- Seed the new variant from the document's baseline variant's binary so the
  -- Yjs editor opens with that state instead of a blank document.
  select * into v_baseline
  from app_public.document_variant
  where id = app_private.baseline_variant_id(p_document_id);
  if not found then
    raise exception 'document % has no variants yet', p_document_id;
  end if;

  if p_order_index is null or p_order_index collate "C" > v_baseline.order_index then
    p_order_index := app_private.place_order_key('app_public.document_variant', 'document_id', p_document_id, p_order_index);
  end if;

  -- A key at or below the baseline's re-baselines the document, which is a
  -- reorder in effect and gated the same way.
  if p_order_index collate "C" <= v_baseline.order_index then
    perform app_private.assert_publisher();
  end if;

  insert into app_public.document_variant
    (id, document_id, display_name, start_at, end_at, order_index, data,
     current_content, current_metadata)
  values (v_id, p_document_id, p_display_name, p_start_at, p_end_at,
          p_order_index, v_baseline.data,
          v_baseline.current_content, v_baseline.current_metadata)
  returning * into v_variant;

  perform app_private.copy_draft_refs(v_baseline.id, v_id);

  return v_variant;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.create_document_variant(uuid, text, uuid, timestamptz, timestamptz, text) is 'Creates a new variant of a document, seeded from the baseline variant. Pass `pVariantId` to pre-allocate the ID client-side. `pOrderIndex` is a fractional key among the document''s variants: null places the variant last, and a key above the baseline''s that another variant holds places it right after that variant. A key at or below the baseline''s makes the new variant the baseline and needs `document_publish`, like any reorder; with `content_write` alone the key must sort above the baseline''s. An optional `pStartAt`/`pEndAt` schedule window may be set at creation; the variant stays an unpublished draft either way. A document holds at most 100 variants (`BL018`).';

grant execute on function app_public.create_document_variant(uuid, text, uuid, timestamptz, timestamptz, text) to ":DB_ROLE_USER";


create or replace function app_public.update_document_variant_settings(
  p_variant_id    uuid,
  p_display_name  text default null,
  p_start_at      timestamptz default null,
  p_end_at        timestamptz default null,
  p_clear_start   boolean default false,
  p_clear_end     boolean default false,
  p_order_index   text default null
) returns app_public.document_variant as $$
declare
  v_variant app_public.document_variant;
begin
  -- A reorder can move the baseline, so it takes the document lock create_document_variant relies on.
  if p_order_index is not null then
    perform 1 from app_public.document d
    join app_public.document_variant v on v.document_id = d.id
    where v.id = p_variant_id
    for no key update of d;
  end if;

  select * into v_variant
  from app_public.document_variant
  where id = p_variant_id
  for update;
  if v_variant.id is null then
    raise exception 'variant % not found', p_variant_id;
  end if;

  if p_order_index collate "C" > (
    select order_index from app_public.document_variant
    where id = app_private.baseline_variant_id(v_variant.document_id)
  ) then
    p_order_index := app_private.place_order_key('app_public.document_variant', 'document_id', v_variant.document_id, p_order_index, p_variant_id);
  end if;

  -- Draft variants serve nobody, so their author may adjust them. Order
  -- changes always escalate: a key below the baseline's would re-baseline
  -- the document, which affects live resolution.
  if p_order_index is not null or v_variant.status <> 'draft' then
    perform app_private.assert_publisher();
  else
    perform app_private.assert_content_write();
  end if;

  update app_public.document_variant
  set display_name = coalesce(p_display_name, display_name),
      start_at = case
        when p_clear_start then null
        when p_start_at is not null then p_start_at
        else start_at
      end,
      end_at = case
        when p_clear_end then null
        when p_end_at is not null then p_end_at
        else end_at
      end,
      order_index = coalesce(p_order_index, order_index),
      updated_at = now()
  where id = p_variant_id
  returning * into v_variant;

  return v_variant;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.update_document_variant_settings(uuid, text, timestamptz, timestamptz, boolean, boolean, text) is 'Updates `displayName` / `startAt` / `endAt` / `orderIndex` for a variant. Use `pClearStart` / `pClearEnd` to set null (omitting the field keeps the existing value). `pOrderIndex` null means "leave unchanged"; a key after the baseline key that another variant holds lands right after that variant. Renaming or rescheduling an unpublished draft needs `content_write`; any order change, or touching a published variant, needs `document_publish`.';

grant execute on function app_public.update_document_variant_settings(uuid, text, timestamptz, timestamptz, boolean, boolean, text) to ":DB_ROLE_USER";


-- Enforces "every document keeps at least one variant" at the function level.
-- See the comment in 05-documents.sql for why a constraint trigger isn't a
-- better fit (cascade vs test-transaction interaction).
create or replace function app_public.delete_document_variant(
  p_variant_id uuid
) returns void as $$
declare
  v_doc_id uuid;
begin
  perform app_private.assert_publisher();

  select document_id into v_doc_id
  from app_public.document_variant
  where id = p_variant_id;
  if v_doc_id is null then
    raise exception 'variant % not found', p_variant_id;
  end if;

  -- lock the parent so concurrent deletes can't both pass the survivor check
  perform 1 from app_public.document where id = v_doc_id for no key update;

  if not exists (
    select 1 from app_public.document_variant
    where document_id = v_doc_id and id <> p_variant_id
  ) then
    raise exception 'cannot delete the last remaining variant of document %', v_doc_id
      using errcode = 'check_violation';
  end if;

  delete from app_public.document_variant where id = p_variant_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.delete_document_variant(uuid) is 'Deletes a variant; refuses to remove a document''s last remaining variant.';

grant execute on function app_public.delete_document_variant(uuid) to ":DB_ROLE_USER";


create or replace function app_public.resolve_default_variant(
  p_document_id uuid,
  p_at          timestamptz default now()
) returns app_public.document_variant
language sql stable as $$
  select v.*
  from app_public.document_variant v
  where v.id = coalesce(
    (select p.id from app_private.document_variant_pick(p_document_id, true, p_at, null) p),
    app_private.baseline_variant_id(p_document_id)
  );
$$;

comment on function app_public.resolve_default_variant(uuid, timestamptz) is 'The variant the editor opens for a document: the one live at the given moment (now when null), else the baseline. Null only when the document has no variants.';

grant execute on function app_public.resolve_default_variant(uuid, timestamptz) to ":DB_ROLE_USER";


create or replace function app_public.document_resolved_variant(
  p_document  app_public.document,
  p_context   app_public.document_variant_context default null,
  p_published boolean default true
) returns app_public.document_variant
language sql stable as $$
  select v.*
  from app_private.document_variant_pick(p_document.id, p_published, (p_context).at, (p_context).variants) v
$$;

comment on function app_public.document_resolved_variant(app_public.document, app_public.document_variant_context, boolean) is 'The variant a read shows for this document under `pContext`: live (`pPublished`, the default) among published variants, or the draft among all variants, which needs `content_read`. Null when no variant matches.';

grant execute on function app_public.document_resolved_variant(app_public.document, app_public.document_variant_context, boolean) to ":DB_ROLE_USER";


create or replace function app_public.document_variant_draft_metadata(
  v app_public.document_variant
) returns jsonb
language sql stable as $$
  select v.current_metadata where (select app_public.has_permission('content_read'))
$$;

comment on function app_public.document_variant_draft_metadata(app_public.document_variant) is 'The draft metadata. Null before the variant''s first sync and without `content_read`.';

grant execute on function app_public.document_variant_draft_metadata(app_public.document_variant) to ":DB_ROLE_USER";
