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


--!include functions/audit-admin.sql
