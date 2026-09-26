-- Uploads finish in the worker, so they are attributed to the uploader;
-- classifier seeding has no session and is not audited.
create or replace function app_private.audit_asset_trigger() returns trigger
security definer language plpgsql as $$
declare
  v_audit_id uuid := uuidv7();
  v_action app_public.audit_action;
  v_actor text;
  v_via text := app_public.current_client_id();
  v_node record;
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

  select * into v_node
  from app_public.asset_tree
  where asset_id = NEW.id
  order by created_at, id
  limit 1;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id, client_id)
  values (v_audit_id, v_action, 'asset', NEW.id, v_actor, v_via);

  insert into app_public.audit_asset_detail
    (audit_id, slug, slug_path, parent_id, node_type, asset_id, name)
  values (v_audit_id, v_node.slug, v_node.slug_path, v_node.parent_id, 'asset', NEW.id, NEW.original_filename);

  return NEW;
end;
$$;
