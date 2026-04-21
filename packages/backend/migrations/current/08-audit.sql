create type app_public.audit_action as enum (
  'PAGE_CREATED', 'PAGE_UPDATED', 'PAGE_MOVED', 'PAGE_DELETED',
  'SYMBOL_CREATED', 'SYMBOL_UPDATED', 'SYMBOL_MOVED', 'SYMBOL_DELETED',
  'TEMPLATE_CREATED', 'TEMPLATE_UPDATED', 'TEMPLATE_MOVED', 'TEMPLATE_DELETED',
  'DOCUMENT_PUBLISHED', 'DOCUMENT_UNPUBLISHED', 'DOCUMENT_SCHEDULED'
);

create type app_public.audit_entity_type as enum (
  'page', 'symbol', 'template', 'document'
);

create table app_public.audit_log (
  id          uuid primary key not null default uuidv7(),
  action      app_public.audit_action not null,
  entity_type app_public.audit_entity_type not null,
  entity_id   uuid not null,
  user_id     text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now()
);

comment on table app_public.audit_log is E'@interface mode:relational type:entity_type\n@type page references:app_public.audit_page_detail\n@type symbol references:app_public.audit_symbol_detail\n@type template references:app_public.audit_template_detail\n@type document references:app_public.audit_document_detail\nAudit trail for all content management operations.';
comment on column app_public.audit_log.action is 'The action that was performed.';
comment on column app_public.audit_log.entity_type is 'The type of entity that was affected.';
comment on column app_public.audit_log.entity_id is 'The ID of the affected entity.';
comment on column app_public.audit_log.user_id is 'The user who performed the action. Null for system actions.';

create index audit_log_entity_idx on app_public.audit_log(entity_type, entity_id);
create index audit_log_user_idx on app_public.audit_log(user_id);
create index audit_log_created_idx on app_public.audit_log(created_at desc);

create table app_public.audit_page_detail (
  audit_id       uuid primary key references app_public.audit_log(id) on delete cascade,
  slug           text,
  slug_path      text,
  parent_id      uuid,
  old_slug       text,
  old_slug_path  text,
  old_parent_id  uuid,
  metadata       jsonb
);

comment on table app_public.audit_page_detail is 'Detail data for page audit entries.';

create table app_public.audit_symbol_detail (
  audit_id       uuid primary key references app_public.audit_log(id) on delete cascade,
  slug           text,
  slug_path      text,
  parent_id      uuid,
  node_type      text,
  document_id    uuid,
  old_slug       text,
  old_slug_path  text,
  old_parent_id  uuid,
  metadata       jsonb
);

comment on table app_public.audit_symbol_detail is 'Detail data for symbol audit entries.';

create table app_public.audit_template_detail (
  audit_id       uuid primary key references app_public.audit_log(id) on delete cascade,
  slug           text,
  slug_path      text,
  parent_id      uuid,
  node_type      text,
  document_id    uuid,
  old_slug       text,
  old_slug_path  text,
  old_parent_id  uuid,
  metadata       jsonb
);

comment on table app_public.audit_template_detail is 'Detail data for template audit entries.';

create table app_public.audit_document_detail (
  audit_id       uuid primary key references app_public.audit_log(id) on delete cascade,
  document_id    uuid,
  status         text,
  publish_action text
);

comment on table app_public.audit_document_detail is 'Detail data for document publish audit entries.';

alter table app_public.audit_log enable row level security;
alter table app_public.audit_page_detail enable row level security;
alter table app_public.audit_symbol_detail enable row level security;
alter table app_public.audit_template_detail enable row level security;
alter table app_public.audit_document_detail enable row level security;

create policy audit_log_admin_select on app_public.audit_log
  for select using (app_public.current_user_role() = 'admin');

create policy audit_page_detail_admin_select on app_public.audit_page_detail
  for select using (app_public.current_user_role() = 'admin');

create policy audit_symbol_detail_admin_select on app_public.audit_symbol_detail
  for select using (app_public.current_user_role() = 'admin');

create policy audit_template_detail_admin_select on app_public.audit_template_detail
  for select using (app_public.current_user_role() = 'admin');

create policy audit_document_detail_admin_select on app_public.audit_document_detail
  for select using (app_public.current_user_role() = 'admin');

grant select on app_public.audit_log to ":DB_ROLE_USER";
grant select on app_public.audit_page_detail to ":DB_ROLE_USER";
grant select on app_public.audit_symbol_detail to ":DB_ROLE_USER";
grant select on app_public.audit_template_detail to ":DB_ROLE_USER";
grant select on app_public.audit_document_detail to ":DB_ROLE_USER";


create or replace function app_private.audit_page_trigger() returns trigger
security definer language plpgsql as $$
declare
  audit_id uuid := uuidv7();
  user_id text := current_setting('jwt.claims.user_id', true);
  action app_public.audit_action;
begin
  if TG_OP = 'INSERT' then
    action := 'PAGE_CREATED';
  elsif TG_OP = 'DELETE' then
    action := 'PAGE_DELETED';
  elsif OLD.parent_id is distinct from NEW.parent_id then
    action := 'PAGE_MOVED';
  else
    action := 'PAGE_UPDATED';
  end if;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (audit_id, action, 'page',
    case when TG_OP = 'DELETE' then OLD.id else NEW.id end,
    nullif(user_id, ''));

  insert into app_public.audit_page_detail (audit_id, slug, slug_path, parent_id, old_slug, old_slug_path, old_parent_id, metadata)
  values (
    audit_id,
    case when TG_OP = 'DELETE' then OLD.slug else NEW.slug end,
    case when TG_OP = 'DELETE' then OLD.slug_path::text else NEW.slug_path::text end,
    case when TG_OP = 'DELETE' then OLD.parent_id else NEW.parent_id end,
    case when TG_OP != 'INSERT' then OLD.slug end,
    case when TG_OP != 'INSERT' then OLD.slug_path::text end,
    case when TG_OP != 'INSERT' then OLD.parent_id end,
    case when TG_OP = 'DELETE' then OLD.metadata else NEW.metadata end
  );

  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;

create trigger audit_document_tree
  after insert or update or delete on app_public.document_tree
  for each row execute function app_private.audit_page_trigger();


create or replace function app_private.audit_symbol_trigger() returns trigger
security definer language plpgsql as $$
declare
  audit_id uuid := uuidv7();
  user_id text := current_setting('jwt.claims.user_id', true);
  action app_public.audit_action;
begin
  if TG_OP = 'INSERT' then
    action := 'SYMBOL_CREATED';
  elsif TG_OP = 'DELETE' then
    action := 'SYMBOL_DELETED';
  elsif OLD.parent_id is distinct from NEW.parent_id then
    action := 'SYMBOL_MOVED';
  else
    action := 'SYMBOL_UPDATED';
  end if;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (audit_id, action, 'symbol',
    case when TG_OP = 'DELETE' then OLD.id else NEW.id end,
    nullif(user_id, ''));

  insert into app_public.audit_symbol_detail (audit_id, slug, slug_path, parent_id, node_type, document_id, old_slug, old_slug_path, old_parent_id, metadata)
  values (
    audit_id,
    case when TG_OP = 'DELETE' then OLD.slug else NEW.slug end,
    case when TG_OP = 'DELETE' then OLD.slug_path::text else NEW.slug_path::text end,
    case when TG_OP = 'DELETE' then OLD.parent_id else NEW.parent_id end,
    case when TG_OP = 'DELETE' then OLD.node_type else NEW.node_type end,
    case when TG_OP = 'DELETE' then OLD.document_id else NEW.document_id end,
    case when TG_OP != 'INSERT' then OLD.slug end,
    case when TG_OP != 'INSERT' then OLD.slug_path::text end,
    case when TG_OP != 'INSERT' then OLD.parent_id end,
    case when TG_OP = 'DELETE' then OLD.metadata else NEW.metadata end
  );

  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;

create trigger audit_symbol_tree
  after insert or update or delete on app_public.symbol_tree
  for each row execute function app_private.audit_symbol_trigger();


create or replace function app_private.audit_template_trigger() returns trigger
security definer language plpgsql as $$
declare
  audit_id uuid := uuidv7();
  user_id text := current_setting('jwt.claims.user_id', true);
  action app_public.audit_action;
begin
  if TG_OP = 'INSERT' then
    action := 'TEMPLATE_CREATED';
  elsif TG_OP = 'DELETE' then
    action := 'TEMPLATE_DELETED';
  elsif OLD.parent_id is distinct from NEW.parent_id then
    action := 'TEMPLATE_MOVED';
  else
    action := 'TEMPLATE_UPDATED';
  end if;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (audit_id, action, 'template',
    case when TG_OP = 'DELETE' then OLD.id else NEW.id end,
    nullif(user_id, ''));

  insert into app_public.audit_template_detail (audit_id, slug, slug_path, parent_id, node_type, document_id, old_slug, old_slug_path, old_parent_id, metadata)
  values (
    audit_id,
    case when TG_OP = 'DELETE' then OLD.slug else NEW.slug end,
    case when TG_OP = 'DELETE' then OLD.slug_path::text else NEW.slug_path::text end,
    case when TG_OP = 'DELETE' then OLD.parent_id else NEW.parent_id end,
    case when TG_OP = 'DELETE' then OLD.node_type else NEW.node_type end,
    case when TG_OP = 'DELETE' then OLD.document_id else NEW.document_id end,
    case when TG_OP != 'INSERT' then OLD.slug end,
    case when TG_OP != 'INSERT' then OLD.slug_path::text end,
    case when TG_OP != 'INSERT' then OLD.parent_id end,
    case when TG_OP = 'DELETE' then OLD.metadata else NEW.metadata end
  );

  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;

create trigger audit_template_tree
  after insert or update or delete on app_public.template_tree
  for each row execute function app_private.audit_template_trigger();
