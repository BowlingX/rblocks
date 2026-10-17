create table app_public.audit_publish_change (
  id                         uuid primary key not null default uuidv7(),
  audit_id                   uuid not null references app_public.audit_log(id) on delete cascade,
  operation                  app_public.publish_op_kind not null,
  label                      text,
  document_id                uuid,
  variant_id                 uuid,
  variant_name               text,
  item_id                    uuid,
  collection_name            text,
  before_document_history_id uuid references app_public.document_publish_history(id) on delete set null,
  after_document_history_id  uuid references app_public.document_publish_history(id) on delete set null,
  before_item_history_id     uuid references app_public.collection_item_history(id) on delete set null,
  after_item_history_id      uuid references app_public.collection_item_history(id) on delete set null,

  constraint audit_publish_change_one_target check ((variant_id is null) <> (item_id is null))
);

-- A 37k-change publish: first page by label 20 ms, label search 23 ms.
create index audit_publish_change_audit_idx on app_public.audit_publish_change (audit_id, label, id);
create index audit_publish_change_before_document_idx on app_public.audit_publish_change (before_document_history_id) where before_document_history_id is not null;
create index audit_publish_change_after_document_idx on app_public.audit_publish_change (after_document_history_id) where after_document_history_id is not null;
create index audit_publish_change_before_item_idx on app_public.audit_publish_change (before_item_history_id) where before_item_history_id is not null;
create index audit_publish_change_after_item_idx on app_public.audit_publish_change (after_item_history_id) where after_item_history_id is not null;

comment on table app_public.audit_publish_change is E'@behavior -insert -update -delete -query:resource:list -query:resource:connection\nOne content change of an applied publish: a document variant or a collection item that went live or offline, pointing at the history entries before and after it. Read through `AuditPublishDetail.changes`; needs `audit_read`, and its history entries need `content_read`.';
comment on constraint audit_publish_change_audit_id_fkey on app_public.audit_publish_change is E'@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on constraint audit_publish_change_before_document_history_id_fkey on app_public.audit_publish_change is E'@fieldName beforeDocumentHistory\n@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on constraint audit_publish_change_after_document_history_id_fkey on app_public.audit_publish_change is E'@fieldName afterDocumentHistory\n@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on constraint audit_publish_change_before_item_history_id_fkey on app_public.audit_publish_change is E'@fieldName beforeItemHistory\n@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on constraint audit_publish_change_after_item_history_id_fkey on app_public.audit_publish_change is E'@fieldName afterItemHistory\n@behavior -manyRelation:resource:list -manyRelation:resource:connection';
comment on column app_public.audit_publish_change.audit_id is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nThe publish audit entry this change belongs to.';
comment on column app_public.audit_publish_change.operation is '`publish_content` when the target went live, `unpublish` when it went offline, `delete` when a published item deletion went live.';
comment on column app_public.audit_publish_change.label is 'The document name or item title when the publish applied. Null when the target had none.';
comment on column app_public.audit_publish_change.document_id is 'The document of a variant change. Null for item changes.';
comment on column app_public.audit_publish_change.variant_id is 'The variant that changed. Null for item changes.';
comment on column app_public.audit_publish_change.variant_name is 'The variant''s display name when the publish applied. Null for item changes.';
comment on column app_public.audit_publish_change.item_id is 'The collection item that changed. Null for variant changes.';
comment on column app_public.audit_publish_change.collection_name is 'The collection of an item change. Null for variant changes.';
comment on column app_public.audit_publish_change.before_document_history_id is 'The variant''s history entry before the publish. Null for its first publish and once the entry was purged with its document.';
comment on column app_public.audit_publish_change.after_document_history_id is 'The variant''s history entry this publish wrote. Null once it was purged with its document.';
comment on column app_public.audit_publish_change.before_item_history_id is 'The item''s history entry before the publish. Null for its first publish and once the entry was purged with its item.';
comment on column app_public.audit_publish_change.after_item_history_id is 'The item''s history entry this publish wrote. Null once it was purged with its item.';

alter table app_public.audit_publish_change enable row level security;

create policy audit_publish_change_select on app_public.audit_publish_change
  for select using ((select app_public.has_permission('audit_read')));

grant select on app_public.audit_publish_change to ":DB_ROLE_USER";

--!include functions/audit-publish-changes.sql

--!include functions/publish-history-retention.sql
