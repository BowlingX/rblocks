-- Templates are still audited on direct edits (no publish flow).
create or replace function app_private.audit_template_trigger() returns trigger
security definer language plpgsql as $$
declare
  audit_id uuid := uuidv7();
  action app_public.audit_action;
begin
  if TG_OP = 'INSERT' then
    action := 'TEMPLATE_CREATED';
  elsif TG_OP = 'DELETE' then
    action := 'TEMPLATE_DELETED';
  elsif OLD.parent_id is distinct from NEW.parent_id then
    action := 'TEMPLATE_MOVED';
  else
    action := 'TEMPLATE_UPDATED';
  end if;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (audit_id, action, 'template',
    case when TG_OP = 'DELETE' then OLD.id else NEW.id end,
    app_public.current_user_id());

  insert into app_public.audit_template_detail (audit_id, slug, slug_path, parent_id, node_type, document_id, old_slug, old_slug_path, old_parent_id, name)
  values (
    audit_id,
    case when TG_OP = 'DELETE' then OLD.slug else NEW.slug end,
    case when TG_OP = 'DELETE' then OLD.slug_path::text else NEW.slug_path::text end,
    case when TG_OP = 'DELETE' then OLD.parent_id else NEW.parent_id end,
    case when TG_OP = 'DELETE' then OLD.node_type::text else NEW.node_type::text end,
    case when TG_OP = 'DELETE' then OLD.document_id else NEW.document_id end,
    case when TG_OP != 'INSERT' then OLD.slug end,
    case when TG_OP != 'INSERT' then OLD.slug_path::text end,
    case when TG_OP != 'INSERT' then OLD.parent_id end,
    case when TG_OP = 'DELETE' then OLD.name else NEW.name end
  );

  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;
