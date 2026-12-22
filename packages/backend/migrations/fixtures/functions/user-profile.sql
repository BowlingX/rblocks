create or replace function app_public.document_variant_published_by_user(v app_public.document_variant)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = v.published_by;
end;

create or replace function app_public.document_publish_history_published_by_user(h app_public.document_publish_history)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = h.published_by;
end;

create or replace function app_public.document_publish_history_created_by_user(h app_public.document_publish_history)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = h.created_by;
end;

create or replace function app_public.document_tree_created_by_user(n app_public.document_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.created_by;
end;

create or replace function app_public.document_tree_updated_by_user(n app_public.document_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.updated_by;
end;

create or replace function app_public.symbol_tree_created_by_user(n app_public.symbol_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.created_by;
end;

create or replace function app_public.symbol_tree_updated_by_user(n app_public.symbol_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.updated_by;
end;

create or replace function app_public.template_tree_created_by_user(n app_public.template_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.created_by;
end;

create or replace function app_public.template_tree_updated_by_user(n app_public.template_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.updated_by;
end;

create or replace function app_public.published_tree_published_by_user(n app_public.published_tree)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = n.published_by;
end;

create or replace function app_public.audit_publish_detail_user(d app_public.audit_publish_detail)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  join app_public.audit_log al on al.id = d.audit_id
  where up.id = al.user_id;
end;

create or replace function app_public.audit_template_detail_user(d app_public.audit_template_detail)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  join app_public.audit_log al on al.id = d.audit_id
  where up.id = al.user_id;
end;

create or replace function app_public.audit_asset_detail_user(d app_public.audit_asset_detail)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  join app_public.audit_log al on al.id = d.audit_id
  where up.id = al.user_id;
end;

create or replace function app_public.publish_created_by_user(p app_public.publish)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = p.created_by;
end;

create or replace function app_public.publish_submitted_by_user(p app_public.publish)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = p.submitted_by;
end;

create or replace function app_public.publish_operation_created_by_user(o app_public.publish_operation)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = o.created_by;
end;

create or replace function app_public.publish_contributor_profiles(p app_public.publish)
returns setof app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  where up.id = any(p.contributors)
  order by up.name;
end;

create or replace function app_public.audit_publish_detail_contributor_profiles(d app_public.audit_publish_detail)
returns setof app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  where up.id = any(d.contributors)
  order by up.name;
end;

create or replace function app_public.orphaned_document_deleted_by_user(d app_public.orphaned_document)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = d.deleted_by;
end;

comment on function app_public.document_variant_published_by_user(app_public.document_variant) is 'The user who published this variant.';
comment on function app_public.document_publish_history_published_by_user(app_public.document_publish_history) is 'The user who submitted the publish that produced this entry. Null once the user was deleted.';
comment on function app_public.document_publish_history_created_by_user(app_public.document_publish_history) is 'The user who made the change this entry published or unpublished.';
comment on function app_public.document_tree_created_by_user(app_public.document_tree) is 'The user who created this node.';
comment on function app_public.document_tree_updated_by_user(app_public.document_tree) is 'The user who last modified this node.';
comment on function app_public.symbol_tree_created_by_user(app_public.symbol_tree) is 'The user who created this node.';
comment on function app_public.symbol_tree_updated_by_user(app_public.symbol_tree) is 'The user who last modified this node.';
comment on function app_public.template_tree_created_by_user(app_public.template_tree) is 'The user who created this node.';
comment on function app_public.template_tree_updated_by_user(app_public.template_tree) is 'The user who last modified this node.';
comment on function app_public.published_tree_published_by_user(app_public.published_tree) is 'The user who last published this node.';
comment on function app_public.audit_publish_detail_user(app_public.audit_publish_detail) is 'The user who performed this action.';
comment on function app_public.audit_template_detail_user(app_public.audit_template_detail) is 'The user who performed this action.';
comment on function app_public.audit_asset_detail_user(app_public.audit_asset_detail) is 'The user who performed this action. Null for system actions.';
comment on function app_public.publish_created_by_user(app_public.publish) is 'The user who created this publish.';
comment on function app_public.publish_submitted_by_user(app_public.publish) is 'The user who submitted this publish.';
comment on function app_public.publish_operation_created_by_user(app_public.publish_operation) is 'The user who created this operation.';
comment on function app_public.publish_contributor_profiles(app_public.publish) is 'All users who contributed to this publish.';
comment on function app_public.audit_publish_detail_contributor_profiles(app_public.audit_publish_detail) is 'All users who contributed to this publish.';
comment on function app_public.orphaned_document_deleted_by_user(app_public.orphaned_document) is E'@behavior -queryField\nThe user who deleted this document.';

grant execute on function app_public.document_variant_published_by_user(app_public.document_variant) to ":DB_ROLE_USER";
grant execute on function app_public.document_publish_history_published_by_user(app_public.document_publish_history) to ":DB_ROLE_USER";
grant execute on function app_public.document_publish_history_created_by_user(app_public.document_publish_history) to ":DB_ROLE_USER";
grant execute on function app_public.document_tree_created_by_user(app_public.document_tree) to ":DB_ROLE_USER";
grant execute on function app_public.document_tree_updated_by_user(app_public.document_tree) to ":DB_ROLE_USER";
grant execute on function app_public.symbol_tree_created_by_user(app_public.symbol_tree) to ":DB_ROLE_USER";
grant execute on function app_public.symbol_tree_updated_by_user(app_public.symbol_tree) to ":DB_ROLE_USER";
grant execute on function app_public.template_tree_created_by_user(app_public.template_tree) to ":DB_ROLE_USER";
grant execute on function app_public.template_tree_updated_by_user(app_public.template_tree) to ":DB_ROLE_USER";
grant execute on function app_public.published_tree_published_by_user(app_public.published_tree) to ":DB_ROLE_USER";
grant execute on function app_public.audit_publish_detail_user(app_public.audit_publish_detail) to ":DB_ROLE_USER";
grant execute on function app_public.audit_template_detail_user(app_public.audit_template_detail) to ":DB_ROLE_USER";
grant execute on function app_public.audit_asset_detail_user(app_public.audit_asset_detail) to ":DB_ROLE_USER";
grant execute on function app_public.publish_created_by_user(app_public.publish) to ":DB_ROLE_USER";
grant execute on function app_public.publish_submitted_by_user(app_public.publish) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_created_by_user(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_contributor_profiles(app_public.publish) to ":DB_ROLE_USER";
grant execute on function app_public.audit_publish_detail_contributor_profiles(app_public.audit_publish_detail) to ":DB_ROLE_USER";
grant execute on function app_public.orphaned_document_deleted_by_user(app_public.orphaned_document) to ":DB_ROLE_USER";

create or replace function app_public.current_actor_kind() returns app_public.actor_kind
stable parallel safe
begin atomic
  select (case when app_public.current_user_role() = 'service' then 'machine' else 'user' end)::app_public.actor_kind
  where app_public.is_authenticated();
end;

comment on function app_public.current_actor_kind() is 'Whether the request acts as a person or as a machine client. Null when not authenticated.';

grant execute on function app_public.current_actor_kind() to ":DB_ROLE_USER";
grant execute on function app_public.current_actor_kind() to ":DB_ROLE_ANON";

create or replace function app_public.current_user_image() returns text
stable parallel safe
begin atomic
  select up.image from app_public.user_profile up where up.id = app_public.current_user_id();
end;

comment on function app_public.current_user_image() is 'The URL of the profile picture of the currently authenticated user, or null without one.';

grant execute on function app_public.current_user_image() to ":DB_ROLE_USER";
