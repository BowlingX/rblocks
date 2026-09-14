create or replace function app_public.resolve_published_path(
  p_url_path text
) returns app_public.published_tree
stable parallel safe strict
begin atomic
  select pt.*
  from app_public.published_tree pt
  where pt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_published_path(text) is 'Resolves a URL path against the live (published) tree. Leading and trailing slashes are stripped; otherwise the input matches `slugPath` verbatim (URL-form text).';

grant execute on function app_public.resolve_published_path(text) to ":DB_ROLE_USER";

create or replace function app_public.published_tree_active_variant(
  p_row      app_public.published_tree,
  at         timestamptz default now(),
  variant_id uuid default null
) returns app_public.document_variant
language sql stable as $$
  select * from app_public.resolve_active_or_draft_variant(p_row.document_id, at, variant_id)
  where p_row.document_id is not null;
$$;

comment on function app_public.published_tree_active_variant(app_public.published_tree, timestamptz, uuid) is 'The variant for this published row''s document at a given moment. With `variantId`, returns that variant if it belongs to the document, else the baseline. Without it, returns the published variant whose window contains `at`. Null for folder rows or when nothing matches.';

grant execute on function app_public.published_tree_active_variant(app_public.published_tree, timestamptz, uuid) to ":DB_ROLE_USER";

create or replace function app_public.published_tree_breadcrumb(
  p_row app_public.published_tree
) returns setof app_public.published_tree
language sql stable as $$
  select pt.*
  from app_public.published_tree pt
  where pt.path operator(public.@>) p_row.path
  order by public.nlevel(pt.path);
$$;

comment on function app_public.published_tree_breadcrumb(app_public.published_tree) is 'Ancestor chain for this row, ordered root → self.';

grant execute on function app_public.published_tree_breadcrumb(app_public.published_tree) to ":DB_ROLE_USER";
