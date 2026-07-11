create or replace function app_public.asset_gallery_nodes(
  p_parent_id uuid default null,
  p_search text default null,
  p_sort app_public.asset_gallery_sort default 'natural',
  p_desc boolean default false,
  p_category app_public.asset_category[] default null,
  p_mime text[] default null
) returns setof app_public.asset_tree
stable parallel safe rows 100
begin atomic
  select dt.*
  from app_public.asset_tree dt
  join app_public.asset a on a.id = dt.asset_id
  where dt.node_type = 'asset'
    and a.deleted_at is null
    and a.state not in ('pending', 'expired')
    and (p_category is null or a.category = any(p_category))
    and (p_mime is null or a.content_type = any(p_mime))
    and case
      when nullif(trim(p_search), '') is null
        then dt.parent_id is not distinct from p_parent_id
      else a.search_text @@ app_private.asset_search_query(p_search)
    end
  order by
    case when p_sort = 'natural' and not p_desc then dt.sort_path end asc,
    case when p_sort = 'natural' and p_desc then dt.sort_path end desc,
    case when p_sort = 'name' and not p_desc then coalesce(nullif(dt.name, ''), dt.slug) end asc,
    case when p_sort = 'name' and p_desc then coalesce(nullif(dt.name, ''), dt.slug) end desc,
    case when p_sort = 'size' and not p_desc then a.size_bytes end asc nulls last,
    case when p_sort = 'size' and p_desc then a.size_bytes end desc nulls last,
    case when p_sort = 'content_type' and not p_desc then a.content_type end asc,
    case when p_sort = 'content_type' and p_desc then a.content_type end desc,
    case when p_sort = 'created_at' and not p_desc then a.created_at end asc,
    case when p_sort = 'created_at' and p_desc then a.created_at end desc,
    dt.id asc;
end;

comment on function app_public.asset_gallery_nodes(uuid, text, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]) is 'Lists the asset nodes of a folder (direct children; null parent means the tree root), or, when a search term is given, all asset nodes matching the full-text search across the whole tree. `p_category` (null = all) restricts to the given media categories; `p_mime` (null = all) restricts to exact content types — both narrow a type-restricted picker server-side. Sorted by tree order (`natural`, the default; search results follow the same flat tree order), display name, file size, content type or upload time, with a stable id tiebreaker. Soft-deleted assets, pending uploads (no bytes yet) and expired uploads are excluded.';

drop function if exists app_public.asset_gallery_nodes(uuid, text, app_public.asset_gallery_sort, boolean);

grant execute on function app_public.asset_gallery_nodes(uuid, text, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]) to ":DB_ROLE_USER";


create or replace function app_public.asset_folder_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.asset_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.asset_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.asset_tree dt
    where dt.node_type = 'folder'
      and case
        when root_path is null then true
        else dt.path <@ root_path
      end
      and case
        when p_max_depth is null then true
        when root_path is null then nlevel(dt.path) <= p_max_depth
        else nlevel(dt.path) - root_depth <= p_max_depth
      end
    order by dt.sort_path;
end;
$$ language plpgsql stable parallel safe rows 100;

comment on function app_public.asset_folder_subtree(uuid, int) is 'Returns only the folder nodes of an asset subtree as a flat list, ordered for depth-first traversal. Backs the gallery folder pane, which pages assets separately via `assetGalleryNodes`.';

grant execute on function app_public.asset_folder_subtree(uuid, int) to ":DB_ROLE_USER";
