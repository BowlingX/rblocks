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

create or replace function app_public.resolve_published_symbol_path(
  p_url_path text
) returns app_public.published_symbol_tree
stable parallel safe strict
begin atomic
  select ps.*
  from app_public.published_symbol_tree ps
  where ps.slug_path = trim(both '/' from p_url_path) and ps.node_type = 'symbol';
end;

comment on function app_public.resolve_published_symbol_path(text) is 'Resolves a symbol path (e.g. `/navigation/header`) against the live (published) symbol tree. Leading and trailing slashes are stripped.';

grant execute on function app_public.resolve_published_symbol_path(text) to ":DB_ROLE_USER";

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
