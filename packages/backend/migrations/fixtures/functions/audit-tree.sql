-- Templates and assets have no publish flow, so their tree edits are audited
-- directly. TG_ARGV[0] is the tree kind.
create or replace function app_private.audit_tree_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
declare
  audit_id uuid := uuidv7();
  v_tree text := TG_ARGV[0];
  v_row record;
  action app_public.audit_action;
begin
  if TG_OP = 'DELETE' then v_row := OLD; else v_row := NEW; end if;

  action := (upper(v_tree) || case TG_OP
    when 'INSERT' then '_CREATED'
    when 'DELETE' then '_DELETED'
    else case
      when OLD.parent_id is distinct from NEW.parent_id then '_MOVED'
      when OLD.slug is distinct from NEW.slug then '_RENAMED'
      else '_UPDATED'
    end
  end)::app_public.audit_action;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (audit_id, action, v_tree::app_public.audit_entity_type, v_row.id, app_public.current_user_id());

  if v_tree = 'template' then
    insert into app_public.audit_template_detail
      (audit_id, slug, slug_path, parent_id, node_type, document_id, old_slug, old_slug_path, old_parent_id, name, order_index)
    values (
      audit_id, v_row.slug, v_row.slug_path::text, v_row.parent_id, v_row.node_type::text, v_row.document_id,
      case when TG_OP != 'INSERT' then OLD.slug end,
      case when TG_OP != 'INSERT' then OLD.slug_path::text end,
      case when TG_OP != 'INSERT' then OLD.parent_id end,
      v_row.name, v_row.order_index
    );
  else
    insert into app_public.audit_asset_detail
      (audit_id, slug, slug_path, parent_id, node_type, asset_id, old_slug, old_slug_path, old_parent_id, name, order_index)
    values (
      audit_id, v_row.slug, v_row.slug_path::text, v_row.parent_id, v_row.node_type::text, v_row.asset_id,
      case when TG_OP != 'INSERT' then OLD.slug end,
      case when TG_OP != 'INSERT' then OLD.slug_path::text end,
      case when TG_OP != 'INSERT' then OLD.parent_id end,
      v_row.name, v_row.order_index
    );
  end if;

  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;
