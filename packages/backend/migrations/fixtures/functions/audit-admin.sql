create or replace function app_private.audit_admin(
  p_action app_public.audit_action,
  p_target_user_id text default null,
  p_target_client_id text default null,
  p_target_provider_id text default null,
  p_detail jsonb default null
) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_audit_id uuid := uuidv7();
begin
  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (v_audit_id, p_action, 'admin', v_audit_id, app_private.actor_user_id());

  insert into app_public.audit_admin_detail (audit_id, target_user_id, target_client_id, target_provider_id, detail)
  values (v_audit_id, p_target_user_id, p_target_client_id, p_target_provider_id, p_detail);

  return v_audit_id;
end;
$$;

comment on function app_private.audit_admin(app_public.audit_action, text, text, text, jsonb) is 'Writes one administration audit row attributed to the current session, or to no user when the actor is not a user account, as for the ops CLI. Callers gate the action themselves.';

grant execute on function app_private.audit_admin(app_public.audit_action, text, text, text, jsonb) to ":DB_ROLE_USER";
