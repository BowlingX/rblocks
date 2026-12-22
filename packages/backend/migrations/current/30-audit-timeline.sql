create type app_public.audit_target_kind as enum (
  'page', 'symbol', 'collection_item', 'variant', 'template', 'asset', 'publish',
  'user', 'oauth_client', 'identity_provider', 'auth_settings'
);

comment on type app_public.audit_target_kind is 'What an audit event happened to. `page` and `symbol` events, except their permanent deletion from the trash, and `collection_item` events of a publish are derived from publish operations, the rest from `AuditLog` rows.';

create type app_public.audit_event_action as enum (
  'created', 'updated', 'moved', 'renamed', 'deleted', 'uploaded',
  'published', 'unpublished', 'publish_applied', 'publish_failed',
  'invited', 'invite_resent', 'invite_revoked', 'role_changed',
  'banned', 'unbanned', 'sessions_revoked', 'secret_rotated',
  'consent_granted', 'consent_revoked', 'restored', 'purged', 'replaced'
);

comment on type app_public.audit_event_action is 'What happened, normalised across target kinds so one filter covers the whole timeline.';

create type app_public.audit_event_sort as enum ('occurred_at', 'actor', 'target_kind', 'action');

comment on type app_public.audit_event_sort is 'Sort field for the audit timeline. `actor` orders by the acting user''s name, system actions last.';

create type app_private.audit_event_detail as (
  audit_id uuid, target_id text, name text, slug_path text, node_type text, document_id uuid, node_id uuid,
  variant_id uuid, asset_id uuid, publish_operation_id uuid, history_id uuid,
  target_user_id text, target_client_id text, target_provider_id text, summary jsonb
);

--!include functions/audit-timeline.sql

grant select on app_public.audit_event to ":DB_ROLE_USER";

-- Per-arm orders for the type and action sorts, merged across the timeline's sources.
create index audit_log_action_idx
  on app_public.audit_log ((app_private.audit_event_action(action)), created_at, id);
create index audit_log_target_kind_idx
  on app_public.audit_log ((app_private.audit_log_target_kind(entity_type, action)), created_at, id);
create index publish_operation_drafted_action_idx
  on app_public.publish_operation ((app_private.publish_op_event_action(operation)), created_at, id)
  where status <> 'failed' and operation not in ('publish_content', 'unpublish') and tree <> 'collection';
create index publish_operation_drafted_kind_idx
  on app_public.publish_operation ((app_private.publish_tree_target_kind(tree)), created_at, id)
  where status <> 'failed' and operation not in ('publish_content', 'unpublish') and tree <> 'collection';
create index publish_operation_applied_action_idx
  on app_public.publish_operation ((app_private.publish_op_event_action(operation)), applied_at, id)
  where status = 'applied' and (operation in ('publish_content', 'unpublish') or tree = 'collection');
create index publish_operation_applied_kind_idx
  on app_public.publish_operation ((app_private.publish_tree_target_kind(tree)), applied_at, id)
  where status = 'applied' and (operation in ('publish_content', 'unpublish') or tree = 'collection');

