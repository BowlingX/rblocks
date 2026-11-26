create type app_public.asset_state as enum (
  'pending', 'uploaded', 'processing', 'ready', 'failed', 'expired'
);

comment on type app_public.asset_state is 'Upload lifecycle: `pending` → `uploaded` → `processing` → `ready` or `failed`; `expired` marks reaped stale uploads.';

create type app_public.asset_classification_status as enum (
  'pending', 'completed', 'failed', 'skipped'
);

comment on type app_public.asset_classification_status is 'Progress of the automatic classification. `skipped` when no classifier is configured or the type is not classifiable.';

create type app_public.asset_error_reason as enum (
  'too_large', 'mime_mismatch', 'processing_error'
);

comment on type app_public.asset_error_reason is 'Why an asset entered the `failed` state: the uploaded bytes exceeded the size limit, the file content did not match its declared type, or processing crashed (`processing_error` is retryable).';

create type app_public.asset_category as enum ('image', 'video', 'other');

comment on type app_public.asset_category is 'Media category of an asset, fixed at upload start.';

create type app_public.asset_anchor as enum ('nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w');

comment on type app_public.asset_anchor is 'A compass point on the edge of an image, where the watermark is placed.';

create table app_public.asset (
  id                      uuid primary key not null default uuidv7(),
  state                   app_public.asset_state not null default 'pending',
  category                app_public.asset_category not null,
  storage_key             text not null unique,
  content_type            text not null,
  original_filename       text not null,
  size_bytes              bigint,
  etag                    text,
  width                   int,
  height                  int,
  duration_seconds        double precision,
  exif                    jsonb,
  thumbhash               text,
  sha256                  text,
  alt_text                text,
  caption                 text,
  watermark               boolean not null default false,
  watermark_position      app_public.asset_anchor,
  tags                    text[] not null default '{}',
  custom_metadata         jsonb not null default '{}'::jsonb,
  revision                int not null default 1,
  classification_status   app_public.asset_classification_status not null default 'pending',
  classification_provider text,
  classification_model    text,
  classified_at           timestamptz,
  error_reason            app_public.asset_error_reason,
  replaces_asset_id       uuid references app_public.asset(id) on delete cascade,
  search_text             tsvector not null default '',
  deleted_at              timestamptz,
  created_by              text references app_auth."user"(id) on delete set null,
  created_via             text default app_public.current_client_id(),
  updated_by              text references app_auth."user"(id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  constraint asset_content_type_format check (content_type ~ '^[\w.+-]+/[\w.+-]+$'),
  constraint asset_verified_has_size check (
    state not in ('uploaded', 'processing', 'ready') or size_bytes is not null
  ),
  constraint asset_custom_metadata_size check (pg_column_size(custom_metadata) <= 65536),
  constraint asset_replacement_unlisted check (
    replaces_asset_id is null or (state <> 'ready' and deleted_at is not null)
  )
);

comment on table app_public.asset is E'@interface mode:single type:category\n@type image name:ImageAsset attributes:width,height,thumbhash,sha256\n@type video name:VideoAsset attributes:width,height,duration_seconds\n@type other name:FileAsset attributes:sha256\n@behavior -insert -delete\nA media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata.';
comment on column app_public.asset.id is 'Unique identifier of the asset, used as the upload key.';
comment on column app_public.asset.category is E'@behavior +attribute:filterBy\nMedia category discriminating the concrete asset type. Fixed at upload start.';
comment on column app_public.asset.state is E'@behavior -insert -update\nLifecycle state of the upload pipeline.';
comment on column app_public.asset.storage_key is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nObject-storage key. Server-side only.';
comment on constraint asset_storage_key_key on app_public.asset is E'@behavior -single -update -delete';
comment on column app_public.asset.content_type is E'@behavior +attribute:filterBy\nMIME type. Declared at upload start, replaced by the server-detected type during processing.';
comment on column app_public.asset.original_filename is 'Original client filename, for display and downloads only.';
comment on column app_public.asset.size_bytes is 'Byte size verified at finalize. Null until verified.';
comment on column app_public.asset.etag is 'Storage ETag captured at finalize. Null until verified.';
comment on column app_public.asset.width is 'Pixel width. Null before processing.';
comment on column app_public.asset.height is 'Pixel height. Null before processing.';
comment on column app_public.asset.duration_seconds is 'Duration in seconds. Null before processing.';
comment on column app_public.asset.exif is E'@behavior -attribute:select\nExtracted technical metadata (GPS redacted). Null before processing.';
comment on column app_public.asset.thumbhash is 'Base64 ThumbHash preview placeholder. Null before processing.';
comment on column app_public.asset.sha256 is 'Hex SHA-256 of the content. Null before processing.';
comment on column app_public.asset.alt_text is 'Alternative text. Seeded by the classifier when empty; user edits are never overwritten.';
comment on column app_public.asset.tags is 'Search tags. Seeded by the classifier when empty, user-editable.';
comment on column app_public.asset.caption is 'Caption shown with the asset wherever a placement displays one. Null when the asset has no caption.';
comment on column app_public.asset.watermark is 'Whether delivered renditions of this image carry the watermark unless a placement switches it; the public download and the library previews always follow it. Ignored for videos and files.';
comment on column app_public.asset.watermark_position is 'Where the watermark sits. Null uses the configured default position; a position the server does not allow falls back to it as well.';
comment on column app_public.asset.custom_metadata is 'App-defined metadata as JSON, stored verbatim (max 64 KiB).';
comment on column app_public.asset.revision is 'Increases with every change to the editable metadata, including classification filling it in; `updateAssetMetadata` takes the revision an edit started from and fails when it moved on.';
comment on column app_public.asset.classification_status is E'@behavior -insert -update\nProgress of the automatic alt-text/tag classification.';
comment on column app_public.asset.classification_provider is 'Classifier provider (e.g. `anthropic`). Null when not classified.';
comment on column app_public.asset.classification_model is 'Classifier model. Null when not classified.';
comment on column app_public.asset.classified_at is 'When classification completed. Null when not classified.';
comment on column app_public.asset.error_reason is 'Machine-readable failure reason. Null unless `failed`.';
comment on column app_public.asset.replaces_asset_id is 'Set on the upload of a replacement file: the asset whose file it becomes once processed. Such an upload sits in no folder, counts as deleted and disappears when the replacement went through. Null for every asset in the library.';
comment on constraint asset_replaces_asset_id_fkey on app_public.asset is E'@fieldName replacesAsset';
comment on column app_public.asset.search_text is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nTrigger-maintained full-text search document over tree node names, tags, filename and alt text. Server-side only.';
comment on column app_public.asset.deleted_at is E'@behavior +attribute:filterBy\nSoft-delete marker set when the last tree node is removed; cleared on re-link. Purged after the retention window.';
comment on column app_public.asset.created_by is 'User who started the upload.';
comment on column app_public.asset.created_via is E'@behavior -attribute:select\nThe OAuth client the upload was started through. Null for first-party sessions.';
comment on column app_public.asset.updated_by is 'User who last modified the asset.';
comment on column app_public.asset.created_at is E'@behavior +attribute:orderBy\nWhen the upload was started.';

create index asset_active_state_idx on app_public.asset (state) where state <> 'ready';
create index asset_created_at_idx on app_public.asset (created_at desc);
create index asset_classified_recently_idx on app_public.asset (created_at) include (created_by)
  where state = 'ready' and classification_status <> 'skipped';
-- No GIN index on `tags`: nothing queries the array. search_text answers word
-- lookups but not exact-tag containment, which a tag facet would need.
create index asset_search_text_gin_idx on app_public.asset using gin (search_text);
create index asset_sha256_idx on app_public.asset (sha256) where sha256 is not null;
create index asset_deleted_at_idx on app_public.asset (deleted_at) where deleted_at is not null;
create index asset_created_via_idx on app_public.asset (created_via) where created_via is not null;
create index asset_replaces_asset_id_idx on app_public.asset (replaces_asset_id) where replaces_asset_id is not null;
create unique index asset_replacement_in_flight_idx on app_public.asset (replaces_asset_id)
  where replaces_asset_id is not null and state in ('pending', 'uploaded', 'processing');

alter table app_public.asset enable row level security;

create policy asset_select on app_public.asset
  for select using ((select app_public.has_permission('asset_read')));

create policy asset_update on app_public.asset
  for update using ((select app_public.has_permission('asset_write')));

grant select, update (alt_text, caption, watermark, watermark_position, tags, custom_metadata, updated_at) on app_public.asset to ":DB_ROLE_USER";

alter table app_public.content_ref
  add constraint content_ref_asset_fkey
  foreign key (asset_id) references app_public.asset(id) on delete cascade;

comment on constraint content_ref_asset_fkey on app_public.content_ref is E'@foreignFieldName usages';

create table app_private.asset_upload (
  asset_id              uuid primary key references app_public.asset(id) on delete cascade,
  declared_size_bytes   bigint not null,
  declared_content_type text not null,
  multipart_upload_id   text,
  created_at            timestamptz not null default now(),
  expires_at            timestamptz not null
);

comment on table app_private.asset_upload is 'In-flight upload bookkeeping (declared size/type, storage multipart upload id, expiry). Deleted when the upload is finalized; swept by the reaper after expires_at.';

create index asset_upload_expires_at_idx on app_private.asset_upload (expires_at);

--!include functions/asset-touch.sql
--!include functions/audit-asset.sql
--!include functions/asset-published-notify.sql

create trigger _100_touch
  before update on app_public.asset
  for each row execute function app_private.tg__asset_touch();

create trigger _800_audit
  after update of state, alt_text, caption, watermark, watermark_position, tags, custom_metadata on app_public.asset
  for each row execute function app_private.audit_asset_trigger();

create trigger _900_graphql_insert
  after insert on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('create', 'asset:all');
create trigger _900_graphql_update
  after update on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('update', 'asset:all');
create trigger _900_graphql_delete
  after delete on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('delete', 'asset:all');

create trigger _900_graphql_published_update
  after update of state, storage_key, alt_text, caption, watermark, watermark_position, custom_metadata, width, height, thumbhash, deleted_at on app_public.asset
  for each row execute function app_private.tg__asset_published_notify();

create trigger _901_graphql_id_insert
  after insert on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('create', 'asset:id:$1', 'id');
create trigger _901_graphql_id_update
  after update on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('update', 'asset:id:$1', 'id');
create trigger _901_graphql_id_delete
  after delete on app_public.asset
  for each row execute function app_private.tg__graphql_subscription('delete', 'asset:id:$1', 'id');
