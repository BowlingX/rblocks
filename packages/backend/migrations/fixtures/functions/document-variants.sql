create or replace function app_public.create_document_variant(
  p_document_id  uuid,
  p_display_name text,
  p_variant_id   uuid default null,
  p_start_at     timestamptz default null,
  p_end_at       timestamptz default null,
  -- Must be a key `fractional-indexing` can mint, or every later reorder of this
  -- document's variants throws; 'a1' sorts above the baseline's 'a0'.
  p_order_index  text default 'a1'
) returns app_public.document_variant as $$
declare
  v_variant  app_public.document_variant;
  v_baseline app_public.document_variant;
  v_id       uuid := coalesce(p_variant_id, uuidv7());
begin
  perform app_private.assert_content_write();

  -- Lock the parent so a concurrent create/delete can't move the baseline
  -- between the guard below and the insert.
  perform 1 from app_public.document where id = p_document_id for update;

  -- Seed the new variant from the document's baseline variant's binary so the
  -- Yjs editor opens with that state instead of a blank document.
  select * into v_baseline
  from app_public.document_variant
  where id = app_private.baseline_variant_id(p_document_id);
  if not found then
    raise exception 'document % has no variants yet', p_document_id;
  end if;

  -- A key at or below the baseline's re-baselines the document, which is a
  -- reorder in effect and gated the same way.
  if p_order_index collate "C" <= v_baseline.order_index then
    perform app_private.assert_publisher();
  end if;

  insert into app_public.document_variant
    (id, document_id, display_name, start_at, end_at, order_index, data)
  values (v_id, p_document_id, p_display_name, p_start_at, p_end_at,
          p_order_index, v_baseline.data)
  returning * into v_variant;

  return v_variant;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.create_document_variant(uuid, text, uuid, timestamptz, timestamptz, text) is 'Creates a new variant of a document, seeded from the baseline variant. Pass `pVariantId` to pre-allocate the ID client-side, and `pOrderIndex` a fractional key computed from the document''s existing variants. A key at or below the baseline''s makes the new variant the baseline and needs `document_publish`, like any reorder; with `content_write` alone the key must sort above the baseline''s. An optional `pStartAt`/`pEndAt` schedule window may be set at creation; the variant stays an unpublished draft either way.';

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
  select * into v_variant
  from app_public.document_variant
  where id = p_variant_id
  for update;
  if v_variant.id is null then
    raise exception 'variant % not found', p_variant_id;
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
$$ language plpgsql volatile security definer;

comment on function app_public.update_document_variant_settings(uuid, text, timestamptz, timestamptz, boolean, boolean, text) is 'Updates `displayName` / `startAt` / `endAt` / `orderIndex` for a variant. Use `pClearStart` / `pClearEnd` to set null (omitting the field keeps the existing value). `pOrderIndex` null means "leave unchanged". Renaming or rescheduling an unpublished draft needs `content_write`; any order change, or touching a published variant, needs `document_publish`.';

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
  perform 1 from app_public.document where id = v_doc_id for update;

  if not exists (
    select 1 from app_public.document_variant
    where document_id = v_doc_id and id <> p_variant_id
  ) then
    raise exception 'cannot delete the last remaining variant of document %', v_doc_id
      using errcode = 'check_violation';
  end if;

  delete from app_public.document_variant where id = p_variant_id;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.delete_document_variant(uuid) is 'Deletes a variant; refuses to remove a document''s last remaining variant.';

grant execute on function app_public.delete_document_variant(uuid) to ":DB_ROLE_USER";


-- Render-time resolver. Tie-break order: order_index desc → start_at desc
-- nulls last → id. Runs as SECURITY DEFINER because the function bypasses
-- column-level grants to read every column of its return row; anon
-- callers still hit the column-grant fence when they read fields off the
-- returned record.
--
-- A null p_at means now(): GraphQL clients pass `at: null` explicitly, which
-- bypasses the SQL default and would otherwise exclude every scheduled variant.
create or replace function app_public.resolve_active_variant(
  p_document_id uuid,
  p_at          timestamptz default now()
) returns app_public.document_variant
language sql stable security definer set search_path = pg_catalog, public as $$
  select v.*
  from app_public.document_variant v
  where v.document_id = p_document_id
    and v.status in ('published', 'changed')
    and v.published_data is not null
    and (v.start_at is null or v.start_at <= coalesce(p_at, now()))
    and (v.end_at   is null or v.end_at   >  coalesce(p_at, now()))
  order by v.order_index desc,
           v.start_at    desc nulls last,
           v.id
  limit 1
$$;

comment on function app_public.resolve_active_variant(uuid, timestamptz) is 'Returns the published variant for a document whose schedule window contains the given moment (null or omitted means now()). Null when no variant matches.';

grant execute on function app_public.resolve_active_variant(uuid, timestamptz) to ":DB_ROLE_USER";


create or replace function app_public.resolve_default_variant(
  p_document_id uuid,
  p_at          timestamptz default now()
) returns app_public.document_variant
language sql stable security definer set search_path = pg_catalog, public as $$
  select v.*
  from app_public.document_variant v
  where v.id = coalesce(
    (select id from app_public.resolve_active_variant(p_document_id, p_at)),
    app_private.baseline_variant_id(p_document_id)
  );
$$;

comment on function app_public.resolve_default_variant(uuid, timestamptz) is 'Returns the active variant for a document at the given moment, falling back to the baseline if nothing is currently published. Null only when the document has no variants.';

grant execute on function app_public.resolve_default_variant(uuid, timestamptz) to ":DB_ROLE_USER";


create or replace function app_private.resolve_default_variant_id(
  p_document_id uuid,
  p_at          timestamptz default now()
) returns uuid
language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce(
    (select id from app_public.resolve_active_variant(p_document_id, p_at)),
    app_private.baseline_variant_id(p_document_id)
  );
$$;

comment on function app_private.resolve_default_variant_id(uuid, timestamptz) is 'Id-only variant of resolve_default_variant: lets bulk resolvers pick variant ids without materializing the wide variant row (data/current_content/published_data).';

grant execute on function app_private.resolve_default_variant_id(uuid, timestamptz) to ":DB_ROLE_USER";


create or replace function app_public.resolve_active_or_draft_variant(
  p_document_id uuid,
  p_at          timestamptz default now(),
  p_variant_id  uuid default null
) returns app_public.document_variant
language sql stable security definer set search_path = pg_catalog, public as $$
  select v.*
  from app_public.document_variant v
  where v.id = case
    when p_variant_id is not null then
      coalesce(
        (select id from app_public.document_variant
         where id = p_variant_id and document_id = p_document_id),
        app_private.baseline_variant_id(p_document_id)
      )
    else
      (select id from app_public.resolve_active_variant(p_document_id, p_at))
  end;
$$;

comment on function app_public.resolve_active_or_draft_variant(uuid, timestamptz, uuid) is 'Resolves a variant for a document. With `pVariantId`, returns that variant if it belongs to the document, else the baseline. Without it, returns the active variant for the given moment (or null if none matches).';

grant execute on function app_public.resolve_active_or_draft_variant(uuid, timestamptz, uuid) to ":DB_ROLE_USER";
