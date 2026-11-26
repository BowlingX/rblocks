create table app_public.asset_version (
  id                uuid primary key not null default uuidv7(),
  asset_id          uuid not null references app_public.asset(id) on delete cascade,
  version           int not null,
  storage_key       text not null unique,
  content_type      text not null,
  original_filename text not null,
  size_bytes        bigint not null,
  etag              text,
  width             int,
  height            int,
  duration_seconds  double precision,
  exif              jsonb,
  thumbhash         text,
  sha256            text,
  uploaded_by       text references app_auth."user"(id) on delete set null,
  uploaded_at       timestamptz not null,
  replaced_at       timestamptz,

  constraint asset_version_number_unique unique (asset_id, version)
);

create unique index asset_version_current_idx on app_public.asset_version (asset_id) where replaced_at is null;
create index asset_version_replaced_at_idx on app_public.asset_version (replaced_at) where replaced_at is not null;
create index asset_version_uploaded_by_idx on app_public.asset_version (uploaded_by) where uploaded_by is not null;

comment on table app_public.asset_version is E'@behavior -query:resource:list -query:resource:connection\nThe files an asset has had since its file was first replaced, the current one included. An asset whose file was never replaced has no versions. Read through `Asset.versions`; needs `asset_read`.';
comment on constraint asset_version_asset_id_fkey on app_public.asset_version is E'@foreignFieldName versions\n@behavior -manyRelation:resource:list';
comment on constraint asset_version_number_unique on app_public.asset_version is E'@behavior -single -update -delete';
comment on constraint asset_version_storage_key_key on app_public.asset_version is E'@behavior -single -update -delete';
comment on column app_public.asset_version.version is E'@behavior +attribute:orderBy\nCounts the files of the asset from 1, the first upload.';
comment on column app_public.asset_version.storage_key is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nObject-storage key. Server-side only.';
comment on column app_public.asset_version.original_filename is 'Client filename of this file, for display and downloads.';
comment on column app_public.asset_version.exif is E'@behavior -attribute:select\nExtracted technical metadata of this file.';
comment on column app_public.asset_version.uploaded_by is E'@behavior -attribute:select\nThe user who uploaded this file. Null once the user was deleted. Read through `uploadedByUser`.';
comment on column app_public.asset_version.uploaded_at is 'When this file became the asset''s file; for version 1, when the asset was uploaded.';
comment on column app_public.asset_version.replaced_at is 'When another file took its place, by a replacement or by restoring another version. Null for the file the asset serves now. Replaced files are removed after the version retention window.';

alter table app_public.asset_version enable row level security;

create policy asset_version_select on app_public.asset_version
  for select using ((select app_public.has_permission('asset_read')));

grant select on app_public.asset_version to ":DB_ROLE_USER";

--!include functions/asset-versions.sql
