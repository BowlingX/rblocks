-- Owner-owned, so RLS does not apply inside them (see search-query.sql for why the
-- indexes need that), with the same `asset_read` check re-imposed as an ordinary
-- qual. Row-independent, so it compiles to a one-time filter and granting these to
-- the app role exposes nothing: the check gates the scan itself.
create or replace view app_private.readable_asset as
  select a.* from app_public.asset a
  where (select app_private.require_permission('asset_read'));

create or replace view app_private.readable_asset_tree as
  select t.* from app_public.asset_tree t
  where (select app_private.require_permission('asset_read'));

grant select on app_private.readable_asset to ":DB_ROLE_USER";
grant select on app_private.readable_asset_tree to ":DB_ROLE_USER";


-- Plain SQL and free of a SET clause so the planner inlines it: only an inlined
-- body lets the caller's LIMIT reach the sort_path index and stop after one page.
create or replace function app_public.asset_folder_nodes(
  p_parent_id uuid default null,
  p_sort app_public.asset_gallery_sort default 'natural',
  p_desc boolean default false,
  p_category app_public.asset_category[] default null,
  p_mime text[] default null
) returns setof app_public.asset_tree
language sql stable parallel safe rows 100
begin atomic
  select dt.*
  from app_private.readable_asset_tree dt
  join app_private.readable_asset a on a.id = dt.asset_id
  where dt.node_type = 'asset'
    and a.deleted_at is null
    and a.state not in ('pending', 'expired')
    and (p_category is null or a.category = any(p_category))
    and (p_mime is null or a.content_type = any(p_mime))
    -- Spelled out rather than `is not distinct from`: the null-safe operator
    -- is not indexable, so a flat library degrades to a full scan of the tree.
    and ((p_parent_id is null and dt.parent_id is null) or dt.parent_id = p_parent_id)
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

comment on function app_public.asset_folder_nodes(uuid, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]) is 'Lists the usable asset nodes directly inside a folder; a null `pParentId` means the tree root. `pCategory` (null = all) restricts to the given media categories and `pMime` (null = all) to exact content types. Sorted by tree order (`natural`, the default), display name, file size, content type or upload time. Use `assetSubtreeNodes` to include nested folders, or `assetSearchNodes` to match a term. Requires the `asset_read` permission.';

grant execute on function app_public.asset_folder_nodes(uuid, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]) to ":DB_ROLE_USER";


-- Plain SQL and free of a SET clause for the same reason as asset_folder_nodes:
-- inlined, the caller's LIMIT reaches the sort_path index, which already orders
-- the tree depth-first. Containment narrows that walk but cannot seek into it,
-- so a rooted listing still pays for the rows sorted ahead of the subtree.
create or replace function app_public.asset_subtree_nodes(
  p_root_id uuid default null,
  p_category app_public.asset_category[] default null
) returns setof app_public.asset_tree
language sql stable parallel safe rows 100
begin atomic
  select dt.*
  from app_private.readable_asset_tree dt
  join app_private.readable_asset a on a.id = dt.asset_id
  where dt.node_type = 'asset'
    and a.deleted_at is null
    and a.state not in ('pending', 'expired')
    and (p_category is null or a.category = any(p_category))
    and (p_root_id is null or dt.path <@ (
      select t.path from app_private.readable_asset_tree t where t.id = p_root_id))
  order by dt.sort_path, dt.id;
end;

comment on function app_public.asset_subtree_nodes(uuid, app_public.asset_category[]) is 'Lists the usable asset nodes anywhere beneath a folder; a null `pRootId` means the whole library. `pCategory` (null = all) restricts to the given media categories. Ordered depth-first, so assets arrive grouped under the folder holding them. Use `assetFolderNodes` for one folder level at a time, or `assetSearchNodes` to match a term. Requires the `asset_read` permission.';

grant execute on function app_public.asset_subtree_nodes(uuid, app_public.asset_category[]) to ":DB_ROLE_USER";


-- plpgsql, and so deliberately NOT inlined: with the caller's LIMIT pushed down the
-- planner prefers walking sort_path and filtering, which never exits early for a
-- rare or unmatched term. Kept opaque it always drives from the search_text GIN
-- index, so cost tracks the number of matches, not the size of the library.
create or replace function app_public.asset_search_nodes(
  p_search text default null,
  p_sort app_public.asset_gallery_sort default 'natural',
  p_desc boolean default false,
  p_category app_public.asset_category[] default null,
  p_mime text[] default null
) returns setof app_public.asset_tree
language plpgsql stable parallel safe rows 100 as $$
begin
  perform app_private.assert_permission('asset_read');

  return query
  select dt.*
  from app_private.readable_asset_tree dt
  join app_private.readable_asset a on a.id = dt.asset_id
  where dt.node_type = 'asset'
    and a.deleted_at is null
    and a.state not in ('pending', 'expired')
    and (p_category is null or a.category = any(p_category))
    and (p_mime is null or a.content_type = any(p_mime))
    and a.search_text @@ app_private.prefix_search_query(p_search)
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
$$;

comment on function app_public.asset_search_nodes(text, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]) is 'Finds usable asset nodes anywhere in the tree whose filename, alt text, tags or holding folder names match `pSearch` (prefix match, all terms required). Returns nothing for a term that normalizes to no searchable text. `pCategory` and `pMime` narrow the result the same way as `assetFolderNodes`, and results follow the same order. Requires the `asset_read` permission.';

grant execute on function app_public.asset_search_nodes(text, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]) to ":DB_ROLE_USER";

drop function if exists app_public.asset_gallery_nodes(uuid, text, app_public.asset_gallery_sort, boolean);
drop function if exists app_public.asset_gallery_nodes(uuid, text, app_public.asset_gallery_sort, boolean, app_public.asset_category[], text[]);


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

comment on function app_public.asset_folder_subtree(uuid, int) is 'Returns only the folder nodes of an asset subtree as a flat list, ordered for depth-first traversal. A null `pRootId` means the whole library and a null `pMaxDepth` the full depth. Assets are listed separately via `assetFolderNodes`, `assetSubtreeNodes` or `assetSearchNodes`.';

grant execute on function app_public.asset_folder_subtree(uuid, int) to ":DB_ROLE_USER";
