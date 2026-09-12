create table app_public.audit_admin_detail (
  audit_id           uuid primary key references app_public.audit_log(id) on delete cascade,
  target_user_id     text,
  target_client_id   text,
  target_provider_id text,
  detail             jsonb
);

comment on table app_public.audit_admin_detail is E'@behavior -insert -update -delete\nDetail data for administration audit entries. Targets are plain ids so the row outlives the deleted user, client or provider.';
comment on column app_public.audit_admin_detail.target_user_id is 'The affected user. Null for client, provider and settings actions.';
comment on column app_public.audit_admin_detail.target_client_id is 'The affected OAuth client id. Null unless the action targets a client.';
comment on column app_public.audit_admin_detail.target_provider_id is 'The affected identity provider id. Null unless the action targets a provider.';
comment on column app_public.audit_admin_detail.detail is 'Action-specific summary such as the previous and new role. Null when the action carries no extra data.';

create index audit_admin_detail_target_user_idx on app_public.audit_admin_detail (target_user_id);

alter table app_public.audit_admin_detail enable row level security;

create policy audit_admin_detail_admin_select on app_public.audit_admin_detail
  for select using ((select app_public.has_permission('audit_read')));

grant select on app_public.audit_admin_detail to ":DB_ROLE_USER";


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
