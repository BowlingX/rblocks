create or replace function app_public.document_variant_affected_slug_paths(
  v app_public.document_variant
) returns text[]
language sql stable security definer set search_path = pg_catalog, public as $$
  select array_agg(pt.slug_path)
  from app_public.published_tree pt
  where pt.document_id = v.document_id
    and pt.slug_path is not null
$$;

comment on function app_public.document_variant_affected_slug_paths(app_public.document_variant) is 'Live page slug paths this variant''s document is published under. Null for non-page documents.';

create or replace function app_public.document_variant_affected_symbol_id(
  v app_public.document_variant
) returns uuid
language sql stable security definer set search_path = pg_catalog, public as $$
  select v.document_id
  where exists (
    select 1 from app_public.symbol_tree st
    where st.document_id = v.document_id
  ) or exists (
    select 1 from app_public.published_symbol_tree pst
    where pst.document_id = v.document_id
  )
$$;

comment on function app_public.document_variant_affected_symbol_id(app_public.document_variant) is 'Symbol document id this variant belongs to, in the draft or the live symbol tree. Null for non-symbol documents.';

grant execute on function app_public.document_variant_affected_slug_paths(app_public.document_variant) to ":DB_ROLE_USER";
grant execute on function app_public.document_variant_affected_symbol_id(app_public.document_variant) to ":DB_ROLE_USER";
