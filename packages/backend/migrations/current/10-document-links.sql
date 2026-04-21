create table app_public.document_link (
  document_id uuid not null references app_public.document(id) on delete cascade,
  linked_id   uuid not null references app_public.document(id) on delete cascade,
  primary key (document_id, linked_id)
);

comment on table app_public.document_link is 'Tracks which documents reference other documents via $symbol-ref nodes. Populated during publishing.';
comment on column app_public.document_link.document_id is 'The document containing the $symbol-ref.';
comment on column app_public.document_link.linked_id is 'The referenced symbol document.';

create index document_link_linked_idx on app_public.document_link(linked_id);

alter table app_public.document_link enable row level security;

create policy document_link_select on app_public.document_link
  for select using (true);

grant select on app_public.document_link to ":DB_ROLE_ANON";
grant select, insert, delete on app_public.document_link to ":DB_ROLE_USER";
