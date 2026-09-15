create type app_public.audit_target_kind as enum (
  'page', 'symbol', 'variant', 'template', 'asset', 'publish',
  'user', 'oauth_client', 'identity_provider', 'auth_settings'
);

comment on type app_public.audit_target_kind is 'What an audit event happened to. `page` and `symbol` events are derived from applied publish operations, the rest from `AuditLog` rows.';

create type app_public.audit_event_action as enum (
  'created', 'updated', 'moved', 'renamed', 'deleted', 'uploaded',
  'published', 'unpublished', 'publish_applied', 'publish_failed',
  'invited', 'invite_resent', 'invite_revoked', 'role_changed',
  'banned', 'unbanned', 'sessions_revoked', 'secret_rotated',
  'consent_granted', 'consent_revoked'
);

comment on type app_public.audit_event_action is 'What happened, normalised across target kinds so one filter covers the whole timeline.';

create type app_public.audit_event_sort as enum ('occurred_at', 'actor', 'target_kind', 'action');

comment on type app_public.audit_event_sort is 'Sort field for the audit timeline. `actor` orders by the acting user''s name, system actions last.';

--!include functions/audit-timeline.sql

grant select on app_public.audit_event to ":DB_ROLE_USER";
