create or replace function app_public.check_tree_slug(
  p_tree app_public.tree_kind,
  p_slug text,
  p_parent_id uuid default null,
  p_node_id uuid default null
) returns app_public.tree_slug_check as $$
declare
  v_table text := format('app_public.%I', p_tree || '_tree');
  v_slug text := coalesce(p_slug, '');
  v_parent_id uuid := p_parent_id;
  v_parent_path text;
  v_found int := 1;
  v_result app_public.tree_slug_check;
begin
  if p_node_id is not null then
    execute format('select parent_id from %s where id = $1', v_table) into v_parent_id using p_node_id;
    get diagnostics v_found = row_count;
    if v_found = 0 then return null; end if;
  end if;

  if v_parent_id is not null then
    execute format('select slug_path from %s where id = $1', v_table) into v_parent_path using v_parent_id;
    get diagnostics v_found = row_count;
  end if;
  if v_found = 0 then
    v_result.problem := 'TREE_PARENT_MISSING';
    return v_result;
  end if;

  if p_tree = 'document' then
    if v_parent_path = '' or (v_slug = '' and (
      v_parent_id is not null
      or exists (select 1 from app_public.document_tree where parent_id = p_node_id)
    )) then
      v_result.problem := 'HOMEPAGE_NESTING';
      return v_result;
    end if;
    v_result.slug_path := app_private.compose_document_slug_path(v_parent_id, v_slug, 'document');
  else
    v_result.slug_path := concat_ws('/', nullif(v_parent_path, ''), v_slug);
  end if;

  if v_slug !~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$' and not (p_tree = 'document' and v_slug = '') then
    v_result.problem := 'INVALID_SLUG';
    return v_result;
  end if;

  execute format('select id, name from %s where slug_path = $1 and id is distinct from $2', v_table)
    into v_result.holder_id, v_result.holder_name using v_result.slug_path, p_node_id;
  if v_result.holder_id is not null then
    v_result.problem := case when v_result.slug_path = '' then 'HOMEPAGE_TAKEN' else 'SLUG_CONFLICT' end;
  end if;
  return v_result;
end;
$$ language plpgsql stable;

comment on function app_public.check_tree_slug(app_public.tree_kind, text, uuid, uuid) is 'Whether a slug is free for a new node under `pParentId`, null being the root, or for a rename of the node `pNodeId`, which keeps its own parent. Null when that node is gone. Sees the nodes the caller may read; creating and renaming check again.';

grant execute on function app_public.check_tree_slug(app_public.tree_kind, text, uuid, uuid) to ":DB_ROLE_USER";
