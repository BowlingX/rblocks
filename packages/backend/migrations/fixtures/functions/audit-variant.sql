-- Skips the implicit baseline variant of a new document and cascaded deletes.
create or replace function app_private.audit_variant_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
declare
  v_audit_id uuid := uuidv7();
  v_row app_public.document_variant;
  v_action app_public.audit_action;
begin
  if TG_OP = 'DELETE' then v_row := OLD; else v_row := NEW; end if;

  if TG_OP = 'INSERT' and not exists (
    select 1 from app_public.document_variant
    where document_id = NEW.document_id and id <> NEW.id
  ) then
    return NEW;
  end if;

  if TG_OP = 'DELETE' and not exists (
    select 1 from app_public.document where id = OLD.document_id
  ) then
    return OLD;
  end if;

  v_action := case TG_OP
    when 'INSERT' then 'VARIANT_CREATED'
    when 'DELETE' then 'VARIANT_DELETED'
    else 'VARIANT_UPDATED'
  end;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (v_audit_id, v_action, 'variant', v_row.id, app_public.current_user_id());

  insert into app_public.audit_variant_detail
    (audit_id, document_id, variant_id, display_name, start_at, end_at, order_index,
     old_display_name, old_start_at, old_end_at, old_order_index)
  values (
    v_audit_id, v_row.document_id, v_row.id, v_row.display_name, v_row.start_at, v_row.end_at, v_row.order_index,
    case when TG_OP = 'UPDATE' and OLD.display_name is distinct from NEW.display_name then OLD.display_name end,
    case when TG_OP = 'UPDATE' and OLD.start_at is distinct from NEW.start_at then OLD.start_at end,
    case when TG_OP = 'UPDATE' and OLD.end_at is distinct from NEW.end_at then OLD.end_at end,
    case when TG_OP = 'UPDATE' and OLD.order_index is distinct from NEW.order_index then OLD.order_index end
  );

  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;
