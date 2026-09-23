-- Definer: `ltree <@` is not leakproof, so under RLS subtree lookups cannot use the gist index.
create or replace function app_public.tree_node_usages(p_node_id uuid)
returns setof app_public.document_variant_ref as $$
declare
  v_tree text;
  v_path ltree;
  v_documents uuid[];
  v_assets uuid[];
begin
  perform app_private.assert_permission('content_read');

  select r.tree, r.path into v_tree, v_path
  from (
    select 'document' as tree, path from app_public.document_tree where id = p_node_id
    union all
    select 'symbol', path from app_public.symbol_tree where id = p_node_id
    union all
    select 'template', path from app_public.template_tree where id = p_node_id
    union all
    select 'asset', path from app_public.asset_tree where id = p_node_id
  ) r;

  if v_tree is null then
    return;
  end if;
  if v_tree = 'asset' then
    perform app_private.assert_permission('asset_read');
  end if;

  if v_tree = 'asset' then
    select array_agg(distinct t.asset_id) into v_assets
    from app_public.asset_tree t
    where t.path <@ v_path and t.asset_id is not null
      and not exists (
        select 1 from app_public.asset_tree o
        where o.asset_id = t.asset_id and not o.path <@ v_path
      );
  else
    select array_agg(distinct n.document_id) into v_documents
    from (
      select t.document_id from app_public.document_tree t
      where v_tree = 'document' and t.path <@ v_path
      union all
      select t.document_id from app_public.symbol_tree t
      where v_tree = 'symbol' and t.path <@ v_path
      union all
      select t.document_id from app_public.template_tree t
      where v_tree = 'template' and t.path <@ v_path
    ) n
    where n.document_id is not null
      and not exists (
        select 1 from app_public.document_tree o
        where o.document_id = n.document_id and (v_tree <> 'document' or not o.path <@ v_path)
      )
      and not exists (
        select 1 from app_public.symbol_tree o
        where o.document_id = n.document_id and (v_tree <> 'symbol' or not o.path <@ v_path)
      )
      and not exists (
        select 1 from app_public.template_tree o
        where o.document_id = n.document_id and (v_tree <> 'template' or not o.path <@ v_path)
      );
  end if;

  if v_assets is null and v_documents is null then
    return;
  end if;

  return query execute
    'select ref.*
     from app_public.document_variant_ref ref
     join app_public.document_variant v on v.id = ref.variant_id
     join app_public.document doc on doc.id = v.document_id and doc.deleted_at is null
     where (ref.asset_id = any ($1) or ref.document_id = any ($2))
       and not v.document_id = any ($2)
     order by ref.variant_id, ref.id'
  using coalesce(v_assets, '{}'), coalesce(v_documents, '{}');
end;
$$ language plpgsql stable strict security definer set search_path = pg_catalog, public;

comment on function app_public.tree_node_usages(uuid) is 'The references that deleting the given page, symbol, template or asset tree node (with its subtree) would leave dangling, ordered by referencing variant. Skips targets another tree node keeps alive and references from documents inside the subtree or in the trash. Empty for an unknown node. Requires `content_read`, plus `asset_read` for asset nodes.';

grant execute on function app_public.tree_node_usages(uuid) to ":DB_ROLE_USER";
