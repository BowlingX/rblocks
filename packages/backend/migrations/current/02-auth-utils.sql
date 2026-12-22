create type app_public.permission as enum (
  'content_read', 'content_write', 'content_read_published',
  'document_publish', 'publish_read', 'audit_read',
  'asset_read', 'asset_write', 'user_manage', 'schema_sync'
);

comment on type app_public.permission is 'Catalogue of application permissions. Each value names a resource and the action it allows, as `resource_action`.';

--!include functions/authentication.sql
