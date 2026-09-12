-- Audit log model:
--   * Documents + symbols are audited at PUBLISH-APPLY time (one row per
--     applied publish, with diff summary), not on draft edits.
--   * Templates are audited on direct edits since they don't have a publish
--     flow.

create type app_public.audit_action as enum (
  'PUBLISH_APPLIED', 'PUBLISH_FAILED',
  'TEMPLATE_CREATED', 'TEMPLATE_UPDATED', 'TEMPLATE_MOVED', 'TEMPLATE_DELETED',
  'USER_INVITED', 'INVITE_RESENT', 'INVITE_REVOKED', 'USER_ROLE_CHANGED',
  'USER_BANNED', 'USER_UNBANNED', 'USER_SESSIONS_REVOKED', 'USER_DELETED',
  'IDENTITY_PROVIDER_CREATED', 'IDENTITY_PROVIDER_UPDATED', 'IDENTITY_PROVIDER_DELETED',
  'OAUTH_CLIENT_CREATED', 'OAUTH_CLIENT_SECRET_ROTATED', 'OAUTH_CLIENT_UPDATED', 'OAUTH_CLIENT_DELETED',
  'AUTH_SETTINGS_UPDATED'
);

create type app_public.audit_entity_type as enum (
  'publish', 'template', 'admin'
);

create table app_public.audit_log (
  id          uuid primary key not null default uuidv7(),
  action      app_public.audit_action not null,
  entity_type app_public.audit_entity_type not null,
  entity_id   uuid not null,
  user_id     text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now()
);

comment on table app_public.audit_log is E'@interface mode:relational type:entity_type\n@type publish references:app_public.audit_publish_detail\n@type template references:app_public.audit_template_detail\n@type admin references:app_public.audit_admin_detail\n@behavior -insert -update -delete\nAudit trail for content management and administration operations. Documents and symbols are audited at publish time; templates are audited on direct edits; user, identity-provider, OAuth-client and login-settings changes are audited as `admin` rows.';
comment on column app_public.audit_log.action is 'The action that was performed.';
comment on column app_public.audit_log.entity_type is 'The type of entity that was affected.';
comment on column app_public.audit_log.entity_id is 'For publish-entity rows: the `Publish` row id. For template rows: the `TemplateTree` row id. For admin rows: the audit row id itself, since users, clients and providers have text ids (see `AuditAdminDetail`).';
comment on column app_public.audit_log.user_id is 'The user who performed the action. Null for system actions and for changes made with the ops CLI, which has no session.';

create index audit_log_entity_idx on app_public.audit_log(entity_type, entity_id);
create index audit_log_user_idx on app_public.audit_log(user_id);
create index audit_log_created_idx on app_public.audit_log(created_at desc);


create table app_public.audit_publish_detail (
  audit_id        uuid primary key references app_public.audit_log(id) on delete cascade,
  -- No FK on publish_id: this table is created before publish (see 12-publish.sql)
  -- and we want audits to outlive deleted publishes anyway.
  publish_id      uuid,
  comment         text,
  contributors    text[] not null default '{}',
  op_count        int not null default 0,
  applied_count   int not null default 0,
  failed_count    int not null default 0,
  skipped_count   int not null default 0,
  affected_docs   uuid[] not null default '{}',
  tree_changes    jsonb,
  content_diffs   jsonb
);

comment on table app_public.audit_publish_detail is E'@behavior -insert -update -delete\nOne row per applied publish. Summarises which docs were affected, who contributed, and a diff for content publishes.';
comment on column app_public.audit_publish_detail.comment is 'The publish comment at the time it was applied.';
comment on column app_public.audit_publish_detail.contributors is 'All editors who contributed to this publish.';
-- Hide the raw jsonb columns from GraphQL — consumers should use the typed
-- treeChangesDetail / contentDiffsList fields surfaced by AuditPublishDetailPlugin.
comment on column app_public.audit_publish_detail.tree_changes is E'@behavior -attribute:select\nPer-op summary of tree ops. Read via `AuditPublishDetail.treeChangesDetail` (typed).';
comment on column app_public.audit_publish_detail.content_diffs is E'@behavior -attribute:select\nPer publish_content op. Read via `AuditPublishDetail.contentDiffsList` (typed).';

-- Exactly one audit row per publish — guards against double-writes on worker retry.
create unique index audit_publish_detail_one_per_publish
  on app_public.audit_publish_detail (publish_id)
  where publish_id is not null;


create table app_public.audit_template_detail (
  audit_id      uuid primary key references app_public.audit_log(id) on delete cascade,
  slug          text,
  slug_path     text,
  parent_id     uuid,
  node_type     text,
  document_id   uuid,
  old_slug      text,
  old_slug_path text,
  old_parent_id uuid,
  name          text
);

comment on table app_public.audit_template_detail is E'@behavior -insert -update -delete\nDetail data for template direct-edit audit entries.';


alter table app_public.audit_log enable row level security;
alter table app_public.audit_publish_detail enable row level security;
alter table app_public.audit_template_detail enable row level security;

create policy audit_log_admin_select on app_public.audit_log
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_publish_detail_admin_select on app_public.audit_publish_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_template_detail_admin_select on app_public.audit_template_detail
  for select using ((select app_public.has_permission('audit_read')));

grant select on app_public.audit_log to ":DB_ROLE_USER";
grant select on app_public.audit_publish_detail to ":DB_ROLE_USER";
grant select on app_public.audit_template_detail to ":DB_ROLE_USER";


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

create trigger audit_template_tree
  after insert or update or delete on app_public.template_tree
  for each row execute function app_private.audit_template_trigger();
