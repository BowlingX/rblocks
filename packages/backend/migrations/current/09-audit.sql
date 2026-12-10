-- Documents and symbols are audited when a publish applies; templates and
-- asset nodes have no publish flow, so they are audited on direct edits.

create type app_public.audit_action as enum (
  'PUBLISH_APPLIED', 'PUBLISH_FAILED',
  'TEMPLATE_CREATED', 'TEMPLATE_UPDATED', 'TEMPLATE_MOVED', 'TEMPLATE_RENAMED', 'TEMPLATE_DELETED',
  'ASSET_CREATED', 'ASSET_UPDATED', 'ASSET_MOVED', 'ASSET_RENAMED', 'ASSET_DELETED',
  'USER_CREATED', 'USER_INVITED', 'INVITE_RESENT', 'INVITE_REVOKED', 'USER_ROLE_CHANGED',
  'USER_BANNED', 'USER_UNBANNED', 'USER_SESSIONS_REVOKED', 'USER_DELETED',
  'IDENTITY_PROVIDER_CREATED', 'IDENTITY_PROVIDER_UPDATED', 'IDENTITY_PROVIDER_DELETED',
  'OAUTH_CLIENT_CREATED', 'OAUTH_CLIENT_SECRET_ROTATED', 'OAUTH_CLIENT_UPDATED', 'OAUTH_CLIENT_DELETED',
  'AUTH_SETTINGS_UPDATED',
  'ASSET_UPLOADED', 'ASSET_METADATA_UPDATED',
  'OAUTH_CONSENT_GRANTED', 'OAUTH_CONSENT_REVOKED',
  'VARIANT_CREATED', 'VARIANT_UPDATED', 'VARIANT_DELETED',
  'COLLECTION_ITEM_CREATED', 'COLLECTION_ITEM_UPDATED', 'COLLECTION_ITEM_MOVED',
  'COLLECTION_ITEM_DELETED', 'COLLECTION_ITEM_RESTORED', 'COLLECTION_ITEM_PURGED',
  'ASSET_PURGED', 'ASSET_REPLACED', 'ASSET_VERSION_RESTORED',
  'TEMPLATE_PURGED', 'PAGE_PURGED', 'SYMBOL_PURGED'
);

create type app_public.audit_entity_type as enum (
  'publish', 'template', 'asset', 'admin', 'variant', 'collection_item', 'content_node'
);

create table app_public.audit_log (
  id          uuid primary key not null default uuidv7(),
  action      app_public.audit_action not null,
  entity_type app_public.audit_entity_type not null,
  entity_id   uuid not null,
  user_id     text references app_auth."user"(id) on delete set null,
  client_id   text default app_public.current_client_id(),
  created_at  timestamptz not null default now()
);

comment on table app_public.audit_log is E'@interface mode:relational type:entity_type\n@type publish references:app_public.audit_publish_detail\n@type template references:app_public.audit_template_detail\n@type asset references:app_public.audit_asset_detail\n@type admin references:app_public.audit_admin_detail\n@type variant references:app_public.audit_variant_detail\n@type collection_item references:app_public.audit_collection_item_detail\n@type content_node references:app_public.audit_content_node_detail\n@behavior -insert -update -delete\nAudit trail for content management and administration operations. Documents and symbols are audited at publish time, their permanent deletion from the trash as `content_node` rows; templates, asset tree nodes, asset uploads, variant settings and collection item lifecycle changes are audited on direct edits; user, identity-provider, OAuth-client, OAuth-consent and login-settings changes are audited as `admin` rows. `auditEvents` flattens all of it into one timeline.';
comment on column app_public.audit_log.action is 'The action that was performed.';
comment on column app_public.audit_log.entity_type is 'The type of entity that was affected.';
comment on column app_public.audit_log.entity_id is 'For publish-entity rows: the `Publish` row id. For template rows: the `TemplateTree` row id. For asset tree rows: the `AssetTree` row id; for `ASSET_UPLOADED`, `ASSET_METADATA_UPDATED`, `ASSET_REPLACED` and `ASSET_VERSION_RESTORED` rows: the `Asset` id. For variant rows: the `DocumentVariant` id. For collection item rows: the `CollectionItem` id. For content node rows: the `DocumentTree` or `SymbolTree` row id the trash entry had, or the `Document` id of an entry without a node. For admin rows: the audit row id itself, since users, clients and providers have text ids (see `AuditAdminDetail`).';
comment on column app_public.audit_log.user_id is 'The user who performed the action. Null for system actions and for changes made with the ops CLI, which has no session.';
comment on column app_public.audit_log.client_id is 'The OAuth client the action went through: an app acting for the user, or a machine client acting as itself. Null for first-party sessions, the ops CLI and system actions.';

create index audit_log_entity_idx on app_public.audit_log(entity_type, entity_id);
create index audit_log_user_idx on app_public.audit_log(user_id, created_at desc, id desc);
create index audit_log_entity_text_idx on app_public.audit_log((entity_id::text));
create index audit_log_created_idx on app_public.audit_log(created_at desc, id desc);
create index audit_log_client_idx on app_public.audit_log(client_id) where client_id is not null;
create index audit_log_deleted_entity_idx
  on app_public.audit_log (entity_type, entity_id, created_at desc, id desc)
  where action in ('TEMPLATE_DELETED', 'ASSET_DELETED');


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
  tree_changes    jsonb
);

comment on table app_public.audit_publish_detail is E'@behavior -insert -update -delete\nOne row per applied publish. Summarises which docs were affected and who contributed; its content changes are listed by `changes`.';
comment on column app_public.audit_publish_detail.comment is 'The publish comment at the time it was applied.';
comment on column app_public.audit_publish_detail.contributors is 'All editors who contributed to this publish.';
comment on column app_public.audit_publish_detail.tree_changes is E'@behavior -attribute:select\nPer-op summary of tree ops. Read via `AuditPublishDetail.treeChangesDetail` (typed).';

-- Exactly one audit row per publish; guards against double-writes on worker retry.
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
  name          text,
  order_index   text
);

comment on table app_public.audit_template_detail is E'@behavior -insert -update -delete\nDetail data for template direct-edit audit entries. Deletion rows are the source for `restoreDeletedTemplateNode`; `TEMPLATE_PURGED` rows record nodes deleted permanently from the trash.';
comment on column app_public.audit_template_detail.order_index is 'Sibling order of the node at the time of the action.';

create index audit_template_detail_document_idx on app_public.audit_template_detail (document_id);


create table app_public.audit_asset_detail (
  audit_id      uuid primary key references app_public.audit_log(id) on delete cascade,
  slug          text,
  slug_path     text,
  parent_id     uuid,
  node_type     text,
  asset_id      uuid,
  old_slug      text,
  old_slug_path text,
  old_parent_id uuid,
  name          text,
  order_index   text
);

comment on table app_public.audit_asset_detail is E'@behavior -insert -update -delete\nDetail data for asset tree direct-edit audit entries. Deletion rows are the source for `restoreDeletedAssetNode`; `ASSET_PURGED` rows record nodes deleted permanently from the trash.';
comment on column app_public.audit_asset_detail.asset_id is 'The linked asset. Null for folder nodes.';
comment on column app_public.audit_asset_detail.order_index is 'Sibling order of the node at the time of the action.';


create table app_public.audit_variant_detail (
  audit_id         uuid primary key references app_public.audit_log(id) on delete cascade,
  document_id      uuid not null,
  variant_id       uuid not null,
  display_name     text not null,
  start_at         timestamptz,
  end_at           timestamptz,
  order_index      text not null,
  old_display_name text,
  old_start_at     timestamptz,
  old_end_at       timestamptz,
  old_order_index  text
);

comment on table app_public.audit_variant_detail is E'@behavior -insert -update -delete\nDetail data for variant settings audit entries: the name, schedule window and order of the variant after the action, plus the previous values for updates.';
comment on column app_public.audit_variant_detail.document_id is 'The document the variant belongs to. Kept as a plain id so the row outlives the document.';
comment on column app_public.audit_variant_detail.old_display_name is 'Previous display name. Null unless the action changed it.';
comment on column app_public.audit_variant_detail.old_start_at is 'Previous window start. Null unless the action changed it.';
comment on column app_public.audit_variant_detail.old_end_at is 'Previous window end. Null unless the action changed it.';
comment on column app_public.audit_variant_detail.old_order_index is 'Previous sibling order. Null unless the action changed it.';

create index audit_variant_detail_document_idx on app_public.audit_variant_detail (document_id);


create table app_public.audit_collection_item_detail (
  audit_id        uuid primary key references app_public.audit_log(id) on delete cascade,
  collection_name text not null,
  title           text
);

comment on table app_public.audit_collection_item_detail is E'@behavior -insert -update -delete\nDetail data for collection item audit entries: created, deleted, restored, moved and purged items, and saved edits in collections without a publish flow. Edits of publishable items are audited when published.';
comment on column app_public.audit_collection_item_detail.collection_name is 'The item''s collection.';
comment on column app_public.audit_collection_item_detail.title is 'The item''s title when the action happened. Null when it had none.';


create table app_public.audit_content_node_detail (
  audit_id    uuid primary key references app_public.audit_log(id) on delete cascade,
  slug        text,
  slug_path   text,
  parent_id   uuid,
  node_type   text,
  document_id uuid,
  name        text
);

comment on table app_public.audit_content_node_detail is E'@behavior -insert -update -delete\nDetail data for pages, symbols and their folders deleted permanently from the trash (`PAGE_PURGED`, `SYMBOL_PURGED`): the last-known identity of the trash entry.';
comment on column app_public.audit_content_node_detail.slug_path is 'Null for page folders and for entries without a node.';
comment on column app_public.audit_content_node_detail.node_type is '`folder` or the tree''s leaf kind (`document`, `symbol`).';
comment on column app_public.audit_content_node_detail.document_id is 'The deleted document. Null for folders.';

create index audit_content_node_detail_document_idx on app_public.audit_content_node_detail (document_id);


alter table app_public.audit_log enable row level security;
alter table app_public.audit_publish_detail enable row level security;
alter table app_public.audit_template_detail enable row level security;
alter table app_public.audit_asset_detail enable row level security;
alter table app_public.audit_variant_detail enable row level security;
alter table app_public.audit_collection_item_detail enable row level security;
alter table app_public.audit_content_node_detail enable row level security;

create policy audit_log_admin_select on app_public.audit_log
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_publish_detail_admin_select on app_public.audit_publish_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_template_detail_admin_select on app_public.audit_template_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_asset_detail_admin_select on app_public.audit_asset_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_variant_detail_admin_select on app_public.audit_variant_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_collection_item_detail_admin_select on app_public.audit_collection_item_detail
  for select using ((select app_public.has_permission('audit_read')));

create policy audit_content_node_detail_admin_select on app_public.audit_content_node_detail
  for select using ((select app_public.has_permission('audit_read')));

grant select on app_public.audit_log to ":DB_ROLE_USER";
grant select on app_public.audit_publish_detail to ":DB_ROLE_USER";
grant select on app_public.audit_template_detail to ":DB_ROLE_USER";
grant select on app_public.audit_asset_detail to ":DB_ROLE_USER";
grant select on app_public.audit_variant_detail to ":DB_ROLE_USER";
grant select on app_public.audit_collection_item_detail to ":DB_ROLE_USER";
grant select on app_public.audit_content_node_detail to ":DB_ROLE_USER";


--!include functions/audit-tree.sql

create trigger audit_template_tree
  after insert or update or delete on app_public.template_tree
  for each row execute function app_private.audit_tree_trigger('template');


--!include functions/audit-variant.sql

create trigger audit_document_variant
  after insert or delete on app_public.document_variant
  for each row execute function app_private.audit_variant_trigger();

create trigger audit_document_variant_update
  after update of display_name, start_at, end_at, order_index on app_public.document_variant
  for each row when (
    OLD.display_name is distinct from NEW.display_name
    or OLD.start_at is distinct from NEW.start_at
    or OLD.end_at is distinct from NEW.end_at
    or OLD.order_index is distinct from NEW.order_index
  )
  execute function app_private.audit_variant_trigger();
