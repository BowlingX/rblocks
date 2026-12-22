-- Matching is a UNION of two index-driven branches, not `dt.search_text @@ q or
-- dv.search_text @@ q`: an OR spanning two tables can use neither table's GIN index.
-- SECURITY DEFINER for the reason in search-query.sql. The policies this replaces
-- gate on `content_read`, re-asserted below, which drops the incidental reach a
-- `content_read_published` token had into draft content via changed variants.
create or replace function app_public.find_documents(
  p_query text,
  p_type text[] default null,
  p_limit int default 50
) returns setof app_public.document_tree
language plpgsql stable security definer set search_path = pg_catalog, public
parallel safe rows 50 as $$
declare
  -- A local, not a CTE: a plpgsql variable folds into the plan as a constant, so
  -- the planner keeps the tsvector statistics it needs to size the match set.
  v_q tsquery;
begin
  perform app_private.assert_permission('content_read');
  v_q := app_private.prefix_search_query(p_query);

  if nullif(btrim(p_query), '') is null then
    return query
    select dt.* from app_public.document_tree dt
    where dt.node_type = 'document' and (p_type is null or dt.type = any(p_type))
    order by dt.sort_path, dt.id
    limit least(coalesce(p_limit, 50), 200);
    return;
  end if;

  return query
  with matched as (
    select dt.id, true as name_hit, 0::real as content_rank
    from app_public.document_tree dt
    where dt.node_type = 'document'
      and (p_type is null or dt.type = any(p_type))
      and dt.search_text @@ v_q
    union all
    select dt.id, false, ts_rank_cd(dv.search_text, v_q)
    from app_public.document_variant dv
    join app_public.document_tree dt on dt.document_id = dv.document_id
    where dv.search_text @@ v_q
      and dt.node_type = 'document'
      and (p_type is null or dt.type = any(p_type))
  ),
  best as (
    select id, bool_or(name_hit) as name_hit, max(content_rank) as content_rank
    from matched
    group by id
  )
  select dt.*
  from best
  join app_public.document_tree dt on dt.id = best.id
  order by
    best.name_hit desc,
    ts_rank_cd(dt.search_text, v_q) desc,
    best.content_rank desc,
    dt.sort_path
  limit least(coalesce(p_limit, 50), 200);
end;
$$;

comment on function app_public.find_documents(text, text[], int) is 'Searches page nodes by name, slug path, metadata and draft content (prefix match, all terms required); `pType` restricts to given document types (null = all). Draft content is searched across **every** variant, so a page matches on text that exists only in a scheduled variant and is returned once regardless of how many of its variants matched. Published content is not searched. A null or blank `pQuery` lists the pages in tree order instead; any other query with no searchable terms matches nothing. Requires the `content_read` permission (raises otherwise).';

grant execute on function app_public.find_documents(text, text[], int) to ":DB_ROLE_USER";


create or replace function app_public.find_symbols(
  p_query text,
  p_limit int default 50
) returns setof app_public.symbol_tree
language plpgsql stable security definer set search_path = pg_catalog, public
parallel safe rows 50 as $$
declare
  -- A local, not a CTE: a plpgsql variable folds into the plan as a constant, so
  -- the planner keeps the tsvector statistics it needs to size the match set.
  v_q tsquery;
begin
  perform app_private.assert_permission('content_read');
  v_q := app_private.prefix_search_query(p_query);

  if nullif(btrim(p_query), '') is null then
    return query
    select st.* from app_public.symbol_tree st
    where st.node_type = 'symbol'
    order by st.sort_path, st.id
    limit least(coalesce(p_limit, 50), 200);
    return;
  end if;

  return query
  with matched as (
    select st.id, true as name_hit, 0::real as content_rank
    from app_public.symbol_tree st
    where st.node_type = 'symbol'
      and st.search_text @@ v_q
    union all
    select st.id, false, ts_rank_cd(dv.search_text, v_q)
    from app_public.document_variant dv
    join app_public.symbol_tree st on st.document_id = dv.document_id
    where dv.search_text @@ v_q
      and st.node_type = 'symbol'
  ),
  best as (
    select id, bool_or(name_hit) as name_hit, max(content_rank) as content_rank
    from matched
    group by id
  )
  select st.*
  from best
  join app_public.symbol_tree st on st.id = best.id
  order by
    best.name_hit desc,
    ts_rank_cd(st.search_text, v_q) desc,
    best.content_rank desc,
    st.sort_path
  limit least(coalesce(p_limit, 50), 200);
end;
$$;

comment on function app_public.find_symbols(text, int) is 'Searches symbol nodes by name, slug path and draft content across every variant. Matching, ranking, listing without a query and the required `content_read` permission follow `findDocuments`.';

grant execute on function app_public.find_symbols(text, int) to ":DB_ROLE_USER";


create or replace function app_public.find_templates(
  p_query text,
  p_limit int default 50
) returns setof app_public.template_tree
language plpgsql stable security definer set search_path = pg_catalog, public
parallel safe rows 50 as $$
declare
  -- A local, not a CTE: a plpgsql variable folds into the plan as a constant, so
  -- the planner keeps the tsvector statistics it needs to size the match set.
  v_q tsquery;
begin
  perform app_private.assert_permission('content_read');
  v_q := app_private.prefix_search_query(p_query);

  if nullif(btrim(p_query), '') is null then
    return query
    select tt.* from app_public.template_tree tt
    where tt.node_type = 'template'
    order by tt.sort_path, tt.id
    limit least(coalesce(p_limit, 50), 200);
    return;
  end if;

  return query
  with matched as (
    select tt.id, true as name_hit, 0::real as content_rank
    from app_public.template_tree tt
    where tt.node_type = 'template'
      and tt.search_text @@ v_q
    union all
    select tt.id, false, ts_rank_cd(dv.search_text, v_q)
    from app_public.document_variant dv
    join app_public.template_tree tt on tt.document_id = dv.document_id
    where dv.search_text @@ v_q
      and tt.node_type = 'template'
  ),
  best as (
    select id, bool_or(name_hit) as name_hit, max(content_rank) as content_rank
    from matched
    group by id
  )
  select tt.*
  from best
  join app_public.template_tree tt on tt.id = best.id
  order by
    best.name_hit desc,
    ts_rank_cd(tt.search_text, v_q) desc,
    best.content_rank desc,
    tt.sort_path
  limit least(coalesce(p_limit, 50), 200);
end;
$$;

comment on function app_public.find_templates(text, int) is 'Searches template nodes by name, slug path and draft content across every variant. Matching, ranking, listing without a query and the required `content_read` permission follow `findDocuments`.';

grant execute on function app_public.find_templates(text, int) to ":DB_ROLE_USER";
