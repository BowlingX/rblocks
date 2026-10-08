create type app_public.user_asset_kind as enum ('avatar');

comment on type app_public.user_asset_kind is 'What a user asset is for. `avatar` is the profile picture shown wherever the user appears.';

create type app_public.user_asset_state as enum ('pending', 'ready');

comment on type app_public.user_asset_state is '`pending` while the bytes are being uploaded, `ready` once verified and in use.';

create table app_public.user_asset (
  id           uuid primary key not null default uuidv7(),
  user_id      text not null references app_auth."user"(id) on delete cascade,
  kind         app_public.user_asset_kind not null,
  state        app_public.user_asset_state not null default 'pending',
  storage_key  text not null unique,
  content_type text not null,
  size_bytes   bigint not null,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz,

  constraint user_asset_pending_expires check ((state = 'pending') = (expires_at is not null))
);

comment on table app_public.user_asset is E'@behavior -insert -update -delete -node -query:resource:list -query:resource:connection -query:resource:single\nAn image a user uploaded for their own profile. Kept apart from the asset library, never processed, and visible to its owner only.';
comment on column app_public.user_asset.id is 'Unique identifier of the user asset, used as the upload key.';
comment on column app_public.user_asset.user_id is 'The user who owns the asset.';
comment on column app_public.user_asset.kind is 'What the asset is for.';
comment on column app_public.user_asset.state is 'Upload lifecycle state.';
comment on column app_public.user_asset.storage_key is 'Random object-storage key.';
comment on column app_public.user_asset.content_type is 'MIME type declared at upload start.';
comment on column app_public.user_asset.size_bytes is 'Byte size; declared at upload start, verified when the upload is finished.';
comment on column app_public.user_asset.created_at is 'When the upload was started.';
comment on column app_public.user_asset.expires_at is 'When an unfinished upload is swept. Null once `ready`.';

create unique index user_asset_current_idx on app_public.user_asset (user_id, kind) where state = 'ready';
create index user_asset_user_id_idx on app_public.user_asset (user_id);
create index user_asset_expires_at_idx on app_public.user_asset (expires_at) where expires_at is not null;

alter table app_public.user_asset enable row level security;

create policy user_asset_select on app_public.user_asset
  for select using (user_id = (select app_public.current_user_id()));

grant select on app_public.user_asset to ":DB_ROLE_USER";

--!include functions/user-assets.sql

create trigger _500_delete_user_asset_object
  after delete on app_public.user_asset
  for each row execute function app_private.delete_user_asset_object();
