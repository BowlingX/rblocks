create or replace function app_private.audit_asset_event(
  p_action app_public.audit_action,
  p_asset app_public.asset,
  p_actor text,
  p_via text
) returns void
language plpgsql volatile as $$
declare
  v_audit_id uuid := uuidv7();
  v_node record;
begin
  select * into v_node
  from app_public.asset_tree
  where asset_id = p_asset.id
  order by created_at, id
  limit 1;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id, client_id)
  values (v_audit_id, p_action, 'asset', p_asset.id, p_actor, p_via);

  insert into app_public.audit_asset_detail
    (audit_id, slug, slug_path, parent_id, node_type, asset_id, name)
  values (v_audit_id, v_node.slug, v_node.slug_path, v_node.parent_id, 'asset', p_asset.id, p_asset.original_filename);
end;
$$;

comment on function app_private.audit_asset_event(app_public.audit_action, app_public.asset, text, text) is 'Records an audit entry for an asset by its id, placed at the node the asset was first linked under.';


-- Uploads finish in the worker, so they are attributed to the uploader;
-- classifier seeding has no session and is not audited.
create or replace function app_private.audit_asset_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
declare
  v_action app_public.audit_action;
  v_actor text;
  v_via text := app_public.current_client_id();
begin
  if NEW.state = 'ready' and OLD.state is distinct from 'ready' then
    v_action := 'ASSET_UPLOADED';
    v_actor := coalesce(app_public.current_user_id(), NEW.created_by);
    if app_public.current_user_id() is null then v_via := NEW.created_via; end if;
  elsif OLD.alt_text is distinct from NEW.alt_text
     or OLD.caption is distinct from NEW.caption
     or OLD.watermark is distinct from NEW.watermark
     or OLD.watermark_position is distinct from NEW.watermark_position
     or OLD.tags is distinct from NEW.tags
     or OLD.custom_metadata is distinct from NEW.custom_metadata then
    v_actor := app_public.current_user_id();
    if v_actor is null then return NEW; end if;
    v_action := 'ASSET_METADATA_UPDATED';
  else
    return NEW;
  end if;

  perform app_private.audit_asset_event(v_action, NEW, v_actor, v_via);
  return NEW;
end;
$$;
