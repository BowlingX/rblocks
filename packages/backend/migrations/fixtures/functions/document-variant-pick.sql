-- Inlinable (plain SQL, no definer or settings) unless an argument holds a subquery. Callers pass
-- `p_live` as a literal so the live branch folds and the partial `document_variant_resolver_idx`
-- applies. 2,000 documents: 9 ms live, 11 ms draft; 125 ms when not inlined.
create or replace function app_private.document_variant_pick(
  p_document_id uuid,
  p_live boolean,
  p_at timestamptz,
  p_pins uuid[]
) returns setof app_public.document_variant
language sql stable rows 1 as $$
  select v.*
  from app_public.document_variant v
  where v.document_id = p_document_id
    and (p_live or (select app_public.has_permission('content_read')))
    and (not p_live or (v.status in ('published', 'changed') and v.published_data is not null))
    and (
      v.id = any (p_pins)
      or (
        (v.start_at is null or v.start_at <= coalesce(p_at, now()))
        and (v.end_at is null or v.end_at > coalesce(p_at, now()))
      )
    )
  order by v.id = any (p_pins) desc nulls last, v.order_index desc, v.start_at desc nulls last, v.id
  limit 1
$$;

comment on function app_private.document_variant_pick(uuid, boolean, timestamptz, uuid[]) is 'The variant a read shows for a document: a pinned variant, else the one with the highest order whose window contains `p_at` (now when null), ties by latest start. Live reads (`p_live`) consider published variants only; draft reads every variant and need `content_read`. No row when nothing matches.';

grant execute on function app_private.document_variant_pick(uuid, boolean, timestamptz, uuid[]) to ":DB_ROLE_USER";
