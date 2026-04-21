drop table if exists app_public.document cascade;

create table app_public.document (
  id             uuid primary key not null default uuidv7(),
  data           bytea not null,
  published_data jsonb,
  published_at   timestamptz,
  published_by   text references app_auth."user"(id) on delete set null,
  status         text not null default 'draft',
  scheduled_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint document_status_check check (status in ('draft', 'pending', 'published', 'changed', 'error'))
);

create index document_status_idx on app_public.document(status);
create index document_scheduled_idx on app_public.document(scheduled_at) where scheduled_at is not null;

comment on table app_public.document is 'A collaborative document storing its state as a binary Yjs CRDT snapshot with publishing support.';
comment on column app_public.document.data is 'Binary Yjs document state, synced via Hocuspocus.';
comment on column app_public.document.published_data is 'Serialized JSON of the last published version. Produced asynchronously by the publish worker.';
comment on column app_public.document.published_at is 'When the document was last published.';
comment on column app_public.document.published_by is 'The user who last published this document.';
comment on column app_public.document.status is 'Publishing status: draft, pending, published, changed, or error.';
comment on column app_public.document.scheduled_at is 'Scheduled publish time. The worker will publish at this time.';

alter table app_public.document enable row level security;

create policy document_select_published on app_public.document
  for select using (status = 'published' or app_public.is_authenticated());

create policy document_insert on app_public.document
  for insert with check (app_public.is_authenticated());

create policy document_update on app_public.document
  for update using (app_public.is_authenticated());

create policy document_delete on app_public.document
  for delete using (app_public.is_authenticated());

grant select on table app_public.document to ":DB_ROLE_ANON";
grant select, insert(id, data, created_at), update(data, updated_at, status, published_data, published_at, published_by, scheduled_at), delete on table app_public.document to ":DB_ROLE_USER";

create or replace function app_private.document_status_trigger() returns trigger as $$
begin
  if NEW.data is distinct from OLD.data and OLD.status = 'published' then
    NEW.status := 'changed';
  end if;
  return NEW;
end;
$$ language plpgsql;

create trigger document_status_auto_update
  before update on app_public.document
  for each row
  execute function app_private.document_status_trigger();


drop table if exists app_public.document_publish_history cascade;

create table app_public.document_publish_history (
  id             uuid primary key not null default uuidv7(),
  document_id    uuid not null references app_public.document(id) on delete cascade,
  data           bytea not null,
  published_data jsonb,
  status         text not null default 'pending',
  action         text not null,
  error_reason   text,
  published_by   text not null references app_auth."user"(id),
  created_at     timestamptz not null default now(),

  constraint publish_history_status_check check (status in ('pending', 'processing', 'done', 'error')),
  constraint publish_history_action_check check (action in ('publish', 'unpublish', 'schedule'))
);

create unique index idx_single_pending_publish on app_public.document_publish_history (document_id, status) where status = 'pending';
create index publish_history_document_idx on app_public.document_publish_history(document_id, created_at desc);

comment on table app_public.document_publish_history is 'History of publish operations for documents. Each row stores a snapshot of the document at publish time.';
comment on column app_public.document_publish_history.data is 'Full Yjs binary snapshot at time of publish.';
comment on column app_public.document_publish_history.published_data is 'Serialized JSON produced by the publish worker.';
comment on column app_public.document_publish_history.status is 'Processing status: pending, processing, done, or error.';

alter table app_public.document_publish_history enable row level security;

create policy publish_history_select on app_public.document_publish_history
  for select using (app_public.is_authenticated());

grant select on app_public.document_publish_history to ":DB_ROLE_USER";
