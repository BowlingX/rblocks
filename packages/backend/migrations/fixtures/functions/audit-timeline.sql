create or replace function app_private.audit_event_action(p app_public.audit_action)
returns app_public.audit_event_action
language sql immutable parallel safe as $$
  select case p
    when 'PUBLISH_APPLIED' then 'publish_applied'
    when 'PUBLISH_FAILED' then 'publish_failed'
    when 'TEMPLATE_CREATED' then 'created'
    when 'TEMPLATE_UPDATED' then 'updated'
    when 'TEMPLATE_MOVED' then 'moved'
    when 'TEMPLATE_RENAMED' then 'renamed'
    when 'TEMPLATE_DELETED' then 'deleted'
    when 'TEMPLATE_PURGED' then 'purged'
    when 'PAGE_PURGED' then 'purged'
    when 'SYMBOL_PURGED' then 'purged'
    when 'ASSET_CREATED' then 'created'
    when 'ASSET_UPDATED' then 'updated'
    when 'ASSET_MOVED' then 'moved'
    when 'ASSET_RENAMED' then 'renamed'
    when 'ASSET_DELETED' then 'deleted'
    when 'ASSET_UPLOADED' then 'uploaded'
    when 'ASSET_METADATA_UPDATED' then 'updated'
    when 'ASSET_PURGED' then 'purged'
    when 'ASSET_REPLACED' then 'replaced'
    when 'ASSET_VERSION_RESTORED' then 'restored'
    when 'USER_CREATED' then 'created'
    when 'USER_INVITED' then 'invited'
    when 'INVITE_RESENT' then 'invite_resent'
    when 'INVITE_REVOKED' then 'invite_revoked'
    when 'USER_ROLE_CHANGED' then 'role_changed'
    when 'USER_BANNED' then 'banned'
    when 'USER_UNBANNED' then 'unbanned'
    when 'USER_SESSIONS_REVOKED' then 'sessions_revoked'
    when 'USER_DELETED' then 'deleted'
    when 'IDENTITY_PROVIDER_CREATED' then 'created'
    when 'IDENTITY_PROVIDER_UPDATED' then 'updated'
    when 'IDENTITY_PROVIDER_DELETED' then 'deleted'
    when 'OAUTH_CLIENT_CREATED' then 'created'
    when 'OAUTH_CLIENT_SECRET_ROTATED' then 'secret_rotated'
    when 'OAUTH_CLIENT_UPDATED' then 'updated'
    when 'OAUTH_CLIENT_DELETED' then 'deleted'
    when 'AUTH_SETTINGS_UPDATED' then 'updated'
    when 'OAUTH_CONSENT_GRANTED' then 'consent_granted'
    when 'OAUTH_CONSENT_REVOKED' then 'consent_revoked'
    when 'VARIANT_CREATED' then 'created'
    when 'VARIANT_UPDATED' then 'updated'
    when 'VARIANT_DELETED' then 'deleted'
    when 'COLLECTION_ITEM_CREATED' then 'created'
    when 'COLLECTION_ITEM_UPDATED' then 'updated'
    when 'COLLECTION_ITEM_MOVED' then 'moved'
    when 'COLLECTION_ITEM_DELETED' then 'deleted'
    when 'COLLECTION_ITEM_RESTORED' then 'restored'
    when 'COLLECTION_ITEM_PURGED' then 'purged'
  end::app_public.audit_event_action
$$;

create or replace function app_private.publish_op_event_action(p app_public.publish_op_kind)
returns app_public.audit_event_action
language sql immutable parallel safe as $$
  select case p
    when 'add' then 'created'
    when 'move' then 'moved'
    when 'rename_slug' then 'renamed'
    when 'update_metadata' then 'updated'
    when 'delete' then 'deleted'
    when 'publish_content' then 'published'
    when 'unpublish' then 'unpublished'
  end::app_public.audit_event_action
$$;

create or replace function app_private.admin_audit_target_kind(p app_public.audit_action)
returns app_public.audit_target_kind
language sql immutable parallel safe as $$
  select case
    when p in ('USER_CREATED', 'USER_INVITED', 'INVITE_RESENT', 'INVITE_REVOKED', 'USER_ROLE_CHANGED',
               'USER_BANNED', 'USER_UNBANNED', 'USER_SESSIONS_REVOKED', 'USER_DELETED') then 'user'
    when p in ('IDENTITY_PROVIDER_CREATED', 'IDENTITY_PROVIDER_UPDATED', 'IDENTITY_PROVIDER_DELETED') then 'identity_provider'
    when p = 'AUTH_SETTINGS_UPDATED' then 'auth_settings'
    else 'oauth_client'
  end::app_public.audit_target_kind
$$;

create or replace function app_private.audit_log_target_kind(p_entity_type app_public.audit_entity_type, p_action app_public.audit_action)
returns app_public.audit_target_kind
language sql immutable parallel safe as $$
  select case p_entity_type
    when 'admin' then app_private.admin_audit_target_kind(p_action)
    when 'template' then 'template'::app_public.audit_target_kind
    when 'asset' then 'asset'::app_public.audit_target_kind
    when 'variant' then 'variant'::app_public.audit_target_kind
    when 'publish' then 'publish'::app_public.audit_target_kind
    when 'collection_item' then 'collection_item'::app_public.audit_target_kind
    when 'content_node' then case p_action when 'SYMBOL_PURGED' then 'symbol' else 'page' end::app_public.audit_target_kind
  end
$$;

create or replace function app_private.publish_tree_target_kind(p app_public.publish_tree_kind)
returns app_public.audit_target_kind
language sql immutable parallel safe as $$
  select case p when 'document' then 'page' when 'symbol' then 'symbol' when 'collection' then 'collection_item' end::app_public.audit_target_kind
$$;

-- Only the sort and filter columns of every source, one plain table per arm
-- with the arm predicates outside the union, so a page merges the per-arm
-- indexes; `row_id` keys the detail lookup.
create or replace view app_private.audit_event_core as
select s.source, s.row_id, s.id, s.occurred_at, s.target_kind, s.action, s.audit_action,
       s.actor_user_id, s.actor_client_id, s.publish_id, s.entity_id, s.op_target_id, s.document_ref
from (
  select 'log'::text as source, l.id as row_id, l.id, l.created_at as occurred_at,
         app_private.audit_log_target_kind(l.entity_type, l.action) as target_kind,
         app_private.audit_event_action(l.action) as action, l.action as audit_action, l.user_id as actor_user_id,
         l.client_id as actor_client_id,
         case when l.entity_type = 'publish' then l.entity_id end as publish_id,
         l.entity_id, null::uuid as op_target_id, null::uuid as document_ref,
         null::app_public.publish_op_kind as operation, null::app_public.publish_op_status as status, false as cancelled,
         null::app_public.publish_tree_kind as tree
  from app_public.audit_log l
  union all
  select 'tree', po.id, po.id, po.created_at, app_private.publish_tree_target_kind(po.tree),
         app_private.publish_op_event_action(po.operation), null, po.created_by, po.created_via, po.publish_id, null,
         po.target_id, po.document_ref, po.operation, po.status, po.payload ? 'deleted_at', po.tree
  from app_public.publish_operation po
  union all
  select 'cancel', po.id, md5(po.id::text || ':deleted')::uuid, (po.payload->>'deleted_at')::timestamptz,
         app_private.publish_tree_target_kind(po.tree), 'deleted', null, nullif(po.payload->>'deleted_by', ''),
         nullif(po.payload->>'deleted_via', ''), po.publish_id,
         null, po.target_id, nullif(po.payload->>'document_id', '')::uuid,
         po.operation, po.status, po.payload ? 'deleted_at', po.tree
  from app_public.publish_operation po
  union all
  select 'content', po.id, po.id, po.applied_at, app_private.publish_tree_target_kind(po.tree),
         app_private.publish_op_event_action(po.operation), null, po.applied_by, po.applied_via, po.publish_id, null,
         po.target_id, null, po.operation, po.status, false, po.tree
  from app_public.publish_operation po
) s
-- Collection ops are all content events. The raw `tree` column: the kind function per
-- drafted op cost a count 9 ms on 12k ops.
where (s.source <> 'tree' or (
    s.operation not in ('publish_content', 'unpublish') and s.status <> 'failed' and s.tree <> 'collection'
    and (s.status <> 'skipped' or (s.operation = 'add' and s.cancelled))))
  and (s.source <> 'cancel' or (s.operation = 'add' and s.status = 'skipped' and s.cancelled))
  and (s.source <> 'content' or ((s.operation in ('publish_content', 'unpublish') or s.tree = 'collection') and s.status = 'applied'));

comment on view app_private.audit_event_core is 'The audit timeline before name resolution: `audit_log` rows plus the page and symbol events derived from publish operations and the collection item operations publishes applied, with `row_id` keying the source row.';

create type app_private.audit_event_detail as (
  audit_id uuid, target_id text, name text, slug_path text, node_type text, document_id uuid, node_id uuid,
  variant_id uuid, asset_id uuid, publish_operation_id uuid, history_id uuid,
  target_user_id text, target_client_id text, target_provider_id text, summary jsonb
);

-- One small lookup per event kind, so a call costs a few index probes. Called
-- from the select list of `audit_events` and so only for the rows a page returns.
create or replace function app_private.audit_event_detail_of(p_source text, p_target_kind app_public.audit_target_kind, p_row_id uuid)
returns app_private.audit_event_detail
language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  r app_private.audit_event_detail;
  po app_public.publish_operation;
begin
  if p_source = 'log' then
    if p_target_kind = 'template' then
      select l.id as audit_id, l.entity_id::text as target_id,
             coalesce(nullif(d.name, ''), d.slug) as name, d.slug_path, d.node_type, d.document_id,
             l.entity_id as node_id, null::uuid as variant_id, null::uuid as asset_id,
             null::uuid as publish_operation_id, null::uuid as history_id,
             null::text as target_user_id, null::text as target_client_id, null::text as target_provider_id,
             jsonb_strip_nulls(jsonb_build_object('previousSlugPath', d.old_slug_path, 'parentId', d.parent_id)) as summary
      into r
      from app_public.audit_log l join app_public.audit_template_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    elsif p_target_kind = 'asset' then
      select l.id, l.entity_id::text, coalesce(nullif(d.name, ''), d.slug), d.slug_path, d.node_type, null,
             nullif(l.entity_id, d.asset_id),
             null, d.asset_id, null, null, null, null, null,
             jsonb_strip_nulls(jsonb_build_object('previousSlugPath', d.old_slug_path, 'parentId', d.parent_id))
      into r
      from app_public.audit_log l join app_public.audit_asset_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    elsif p_target_kind in ('page', 'symbol') then
      select l.id, l.entity_id::text, coalesce(nullif(d.name, ''), d.slug), d.slug_path, d.node_type, d.document_id,
             nullif(l.entity_id, d.document_id),
             null, null, null, null, null, null, null,
             jsonb_strip_nulls(jsonb_build_object('parentId', d.parent_id))
      into r
      from app_public.audit_log l join app_public.audit_content_node_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    elsif p_target_kind = 'variant' then
      select l.id, l.entity_id::text, d.display_name, null, null, d.document_id, null, l.entity_id, null, null, null, null, null, null,
             jsonb_strip_nulls(jsonb_build_object(
               'startAt', d.start_at, 'endAt', d.end_at, 'orderIndex', d.order_index,
               'previousDisplayName', d.old_display_name, 'previousStartAt', d.old_start_at,
               'previousEndAt', d.old_end_at, 'previousOrderIndex', d.old_order_index))
      into r
      from app_public.audit_log l join app_public.audit_variant_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    elsif p_target_kind = 'collection_item' then
      select l.id, l.entity_id::text, nullif(d.title, ''), null, null, null, null, null, null, null, null, null, null, null,
             jsonb_build_object('collection', d.collection_name)
      into r
      from app_public.audit_log l join app_public.audit_collection_item_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    elsif p_target_kind = 'publish' then
      select l.id, l.entity_id::text, nullif(d.comment, ''), null, null, null, null, null, null, null, null, null, null, null,
             jsonb_build_object(
               'opCount', d.op_count, 'appliedCount', d.applied_count, 'failedCount', d.failed_count,
               'skippedCount', d.skipped_count, 'affectedDocCount', cardinality(d.affected_docs), 'contributors', d.contributors)
      into r
      from app_public.audit_log l join app_public.audit_publish_detail d on d.audit_id = l.id
      where l.id = p_row_id;
    else
      select l.id, coalesce(d.target_client_id, d.target_user_id, d.target_provider_id),
             case
               when d.target_client_id is not null then coalesce(c.name, d.target_client_id)
               when d.target_user_id is not null then coalesce(u.name, d.detail->>'name', d.detail->>'email', d.target_user_id)
               when d.target_provider_id is not null then coalesce(p."displayName", d.target_provider_id)
             end,
             null, null, null, null, null, null, null, null,
             d.target_user_id, d.target_client_id, d.target_provider_id,
             coalesce(d.detail, '{}'::jsonb)
               || jsonb_strip_nulls(jsonb_build_object('email', coalesce(u.email, d.detail->>'email')))
      into r
      from app_public.audit_log l join app_public.audit_admin_detail d on d.audit_id = l.id
      left join app_auth."user" u on u.id = d.target_user_id
      left join app_auth."oauthClient" c on c."clientId" = d.target_client_id
      left join app_auth."ssoProvider" p on p."providerId" = d.target_provider_id
      where l.id = p_row_id;
    end if;
    return r;
  end if;

  select * into po from app_public.publish_operation where id = p_row_id;
  if p_target_kind = 'collection_item' then
    select (select apd.audit_id from app_public.audit_publish_detail apd where apd.publish_id = po.publish_id),
           po.target_id::text, nullif(po.payload->>'title', ''), null, null, null, null, null, null,
           po.id, null, null, null, null,
           jsonb_strip_nulls(jsonb_build_object(
             'collection', po.payload->>'collection', 'draft', case when po.status <> 'applied' then true end))
    into r;
  elsif p_source = 'tree' then
    select apd.audit_id, po.target_id::text,
           coalesce(nullif(n.name, ''), nullif(po.payload->>'name', ''), nullif(po.before_tree_state->>'name', ''),
                    nullif(po.deleted_subtree_snapshot->0->'tree_row'->>'name', ''), nullif(po.expected_prior_state->>'name', ''),
                    n.slug, po.payload->>'slug', po.expected_prior_state->>'slug'),
           coalesce(n.slug_path, po.deleted_subtree_snapshot->0->'tree_row'->>'slug_path', po.payload->>'slug', po.expected_prior_state->>'slug'),
           coalesce(n.node_type, po.payload->>'node_type', po.before_tree_state->>'node_type',
                    po.deleted_subtree_snapshot->0->'tree_row'->>'node_type', po.expected_prior_state->>'node_type'),
           coalesce(n.document_id, nullif(po.payload->>'document_id', '')::uuid, nullif(po.before_tree_state->>'document_id', '')::uuid,
                    nullif(po.expected_prior_state->>'document_id', '')::uuid),
           po.target_id, null, null, po.id, null, null, null, null,
           jsonb_strip_nulls(jsonb_build_object(
             'newSlug', po.payload->>'new_slug', 'previousSlug', po.expected_prior_state->>'slug',
             'newParentId', po.payload->>'new_parent_id', 'previousParentId', po.expected_prior_state->>'parent_id',
             'draft', case when (po.status <> 'applied') then true end))
    into r
    from (select 1) x
    left join app_public.audit_publish_detail apd on apd.publish_id = po.publish_id
    left join lateral (
      select t.name, t.slug, t.slug_path, t.node_type, t.document_id
      from app_private.content_tree_node t
      where t.tree = po.tree::text::app_public.tree_kind and t.id = po.target_id
    ) n on true;
  elsif p_source = 'cancel' then
    select null, po.target_id::text, coalesce(nullif(po.payload->>'name', ''), po.payload->>'slug'), po.payload->>'slug',
           po.payload->>'node_type', nullif(po.payload->>'document_id', '')::uuid,
           po.target_id, null, null, po.id, null, null, null, null, jsonb_build_object('draft', true)
    into r;
  else
    select apd.audit_id, po.target_id::text,
           coalesce(nullif(n.name, ''), n.slug, nullif(dn.state->>'name', ''), dn.state->>'slug'),
           coalesce(n.slug_path, dn.state->>'slug_path', dn.state->>'slug'),
           coalesce(n.node_type, dn.state->>'node_type'),
           coalesce(v.document_id, h.document_id, n.document_id),
           coalesce(n.id, dn.target_id), po.target_id, null, po.id, h.id, null, null, null,
           jsonb_strip_nulls(jsonb_build_object('draftedAt', po.created_at, 'variantName', coalesce(v.display_name, (
             select vd.display_name
             from app_public.audit_log l join app_public.audit_variant_detail vd on vd.audit_id = l.id
             where l.entity_type = 'variant' and l.entity_id = po.target_id
             order by l.created_at desc, l.id desc limit 1))))
    into r
    from (select 1) x
    left join app_public.audit_publish_detail apd on apd.publish_id = po.publish_id
    left join app_public.document_variant v on v.id = po.target_id
    left join lateral (
      select t.id, t.name, t.slug, t.slug_path, t.node_type, t.document_id
      from app_private.content_tree_node t
      where t.tree = po.tree::text::app_public.tree_kind and t.document_id = v.document_id
      order by t.id limit 1
    ) n on true
    left join lateral (
      select h.id, h.document_id from app_public.document_publish_history h
      where h.publish_id = po.publish_id and h.variant_id = po.target_id
      order by h.created_at desc, h.id desc limit 1
    ) h on true
    -- A deleted node keeps its last state in the trash.
    left join lateral (
      select del.target_id, coalesce(del.deleted_subtree_snapshot->0->'tree_row', del.expected_prior_state) as state
      from app_public.publish_operation del
      where n.id is null and del.operation = 'delete' and del.status = 'applied'
        and del.expected_prior_state->>'document_id' = v.document_id::text
      order by del.publish_id desc, del.id desc limit 1
    ) dn on true;
  end if;
  return r;
end;
$$;

create or replace view app_public.audit_event as
select c.id, c.occurred_at, c.target_kind, c.action, c.audit_action, c.actor_user_id,
       nullif(c.actor_client_id, c.actor_user_id) as via_client_id,
       d.audit_id, d.target_id, d.name, d.slug_path, d.node_type, d.document_id, d.node_id,
       d.variant_id, d.asset_id, c.publish_id, d.publish_operation_id, d.history_id,
       d.target_user_id, d.target_client_id, d.target_provider_id, d.summary
from app_private.audit_event_core c
cross join lateral app_private.audit_event_detail_of(c.source, c.target_kind, c.row_id) d
where app_private.require_permission('audit_read');

comment on view app_public.audit_event is E'@interface mode:single type:target_kind\n@type page name:AuditPageEvent attributes:document_id,node_id,slug_path,node_type,variant_id,publish_id,publish_operation_id,history_id\n@type symbol name:AuditSymbolEvent attributes:document_id,node_id,slug_path,node_type,variant_id,publish_id,publish_operation_id,history_id\n@type collection_item name:AuditCollectionItemEvent attributes:publish_id,publish_operation_id\n@type variant name:AuditVariantEvent attributes:document_id,variant_id\n@type template name:AuditTemplateEvent attributes:document_id,node_id,slug_path,node_type\n@type asset name:AuditAssetEvent attributes:asset_id,node_id,slug_path,node_type\n@type publish name:AuditPublishEvent attributes:publish_id\n@type user name:AuditUserEvent attributes:target_user_id\n@type oauth_client name:AuditOauthClientEvent attributes:target_client_id,target_user_id\n@type identity_provider name:AuditIdentityProviderEvent attributes:target_provider_id\n@type auth_settings name:AuditAuthSettingsEvent\n@primaryKey id\n@behavior -insert -update -delete -query:resource:list -query:resource:connection -query:resource:single -totalCount\nOne entry of the unified audit timeline: `AuditLog` rows plus page and symbol changes and applied collection item operations derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`.';
comment on column app_public.audit_event.id is 'The `AuditLog` row id, or the `PublishOperation` id for the page and symbol events derived from publish operations and collection item events of a publish.';
comment on column app_public.audit_event.occurred_at is 'When the change took effect.';
comment on column app_public.audit_event.audit_action is 'The underlying `AuditLog` action. Null for collection item events of a publish and for page and symbol events other than `purged`, which have no audit row of their own.';
comment on column app_public.audit_event.actor_user_id is 'Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI.';
comment on column app_public.audit_event.via_client_id is 'The OAuth client the actor acted through, including the app a session was handed off from. Null for sessions someone signed in to directly and for system actions, and for machine clients, which appear as the actor themselves.';
comment on column app_public.audit_event.audit_id is 'The `AuditLog` row backing this event; for page and symbol events and collection item events of a publish the row of the publish that applied them. Null while unpublished and once that row was pruned.';
comment on column app_public.audit_event.target_id is 'Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings.';
comment on column app_public.audit_event.name is 'Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known.';
comment on column app_public.audit_event.slug_path is 'Slug path of the tree node at the time of the event. Null for folders without one and once nothing is known.';
comment on column app_public.audit_event.node_type is '`folder` or the tree''s leaf kind (`document`, `symbol`, `template`, `asset`).';
comment on column app_public.audit_event.document_id is 'The affected document. Null once nothing is known.';
comment on column app_public.audit_event.node_id is 'The affected tree node. Null for content-only events on documents whose node is gone, for purged documents that had no node, and for asset upload and metadata events.';
comment on column app_public.audit_event.variant_id is 'The affected variant: the changed variant for variant events, the published or unpublished variant for content events. Null for tree events.';
comment on column app_public.audit_event.asset_id is 'The affected asset. Null for folders.';
comment on column app_public.audit_event.publish_id is 'The publish this event belongs to.';
comment on column app_public.audit_event.publish_operation_id is 'The publish operation behind a page, symbol or collection item event.';
comment on column app_public.audit_event.history_id is 'The `DocumentPublishHistory` row written by a content event. Null for tree events and once the row was pruned.';
comment on column app_public.audit_event.target_user_id is 'The affected user; for consent events the consenting user.';
comment on column app_public.audit_event.target_client_id is 'The affected OAuth client.';
comment on column app_public.audit_event.target_provider_id is 'The affected identity provider.';
comment on column app_public.audit_event.summary is 'Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user''s `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet.';

create or replace function app_public.audit_event_actor(e app_public.audit_event)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = e.actor_user_id;
end;

create or replace function app_public.audit_event_via_client(e app_public.audit_event)
returns app_public.oauth_client_profile stable
begin atomic
  select p.* from app_public.oauth_client_profile p where p."clientId" = e.via_client_id;
end;

create or replace function app_public.audit_event_page_node(e app_public.audit_event)
returns app_public.document_tree stable
begin atomic
  select t.* from app_public.document_tree t where e.target_kind = 'page' and t.id = e.node_id;
end;

create or replace function app_public.audit_event_symbol_node(e app_public.audit_event)
returns app_public.symbol_tree stable
begin atomic
  select t.* from app_public.symbol_tree t where e.target_kind = 'symbol' and t.id = e.node_id;
end;

create or replace function app_public.audit_event_template_node(e app_public.audit_event)
returns app_public.template_tree stable
begin atomic
  select t.* from app_public.template_tree t where e.target_kind = 'template' and t.id = e.node_id;
end;

create or replace function app_public.audit_event_asset_node(e app_public.audit_event)
returns app_public.asset_tree stable
begin atomic
  select t.* from app_public.asset_tree t where t.id = e.node_id;
end;

create or replace function app_public.audit_event_asset(e app_public.audit_event)
returns app_public.asset stable
begin atomic
  select a.* from app_public.asset a where a.id = e.asset_id;
end;

create or replace function app_public.audit_event_variant(e app_public.audit_event)
returns app_public.document_variant stable
begin atomic
  select v.* from app_public.document_variant v where v.id = e.variant_id;
end;

create or replace function app_public.audit_event_publish_operation(e app_public.audit_event)
returns app_public.publish_operation stable
begin atomic
  select po.* from app_public.publish_operation po where po.id = e.publish_operation_id;
end;

create or replace function app_public.audit_event_publish_detail(e app_public.audit_event)
returns app_public.audit_publish_detail stable
begin atomic
  select d.* from app_public.audit_publish_detail d
  where d.publish_id = e.publish_id and e.publish_id is not null;
end;

create or replace function app_public.audit_event_target_user(e app_public.audit_event)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = e.target_user_id;
end;

comment on function app_public.audit_event_actor(app_public.audit_event) is 'The user who performed the action. Null for system actions.';
comment on function app_public.audit_event_via_client(app_public.audit_event) is 'The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is.';
comment on function app_public.audit_event_page_node(app_public.audit_event) is 'The live page tree node of a page event. Null once the node was deleted.';
comment on function app_public.audit_event_symbol_node(app_public.audit_event) is 'The live symbol tree node of a symbol event. Null once the node was deleted.';
comment on function app_public.audit_event_template_node(app_public.audit_event) is 'The live template tree node of a template event. Null once the node was deleted.';
comment on function app_public.audit_event_asset_node(app_public.audit_event) is 'The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted.';
comment on function app_public.audit_event_asset(app_public.audit_event) is 'The asset of an asset event. Null for folders and once the asset was purged.';
comment on function app_public.audit_event_variant(app_public.audit_event) is 'The variant of a variant or content event. Null once the variant was deleted.';
comment on function app_public.audit_event_publish_operation(app_public.audit_event) is 'The applied publish operation behind a page, symbol or collection item event. Null for other events.';
comment on function app_public.audit_event_publish_detail(app_public.audit_event) is 'The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned.';
comment on function app_public.audit_event_target_user(app_public.audit_event) is 'The affected user of a user or consent event. Null once the user was deleted.';

-- Plain SQL (no security definer, no search_path) so the planner inlines it
-- into both callers; the arm predicates then reach the per-arm indexes.
create or replace function app_private.audit_event_matches(
  p_actor_user_id text,
  p_target_kind app_public.audit_target_kind,
  p_action app_public.audit_event_action,
  p_target_id text,
  p_document_id uuid,
  p_publish_id uuid,
  p_from timestamptz,
  p_to timestamptz
) returns setof app_private.audit_event_core
language sql stable as $$
  select c.*
  from app_private.audit_event_core c
  where app_private.require_permission('audit_read')
    and (p_actor_user_id is null or c.actor_user_id = p_actor_user_id)
    and (p_target_kind is null or c.target_kind = p_target_kind)
    and (p_action is null or c.action = p_action)
    and (p_publish_id is null or c.publish_id = p_publish_id)
    and (p_from is null or c.occurred_at >= p_from)
    and (p_to is null or c.occurred_at < p_to)
    and (p_target_id is null
      or c.op_target_id::text = p_target_id
      or (c.source = 'log' and c.target_kind in ('page', 'symbol', 'template', 'asset', 'variant', 'publish', 'collection_item') and c.entity_id::text = p_target_id)
      or (c.source = 'log' and c.target_kind in ('user', 'oauth_client', 'identity_provider') and exists (
        select 1 from app_public.audit_admin_detail ad
        where ad.audit_id = c.id and p_target_id in (ad.target_user_id, ad.target_client_id, ad.target_provider_id))))
    -- `is not null` folds each arm's null placeholders away, so every alternative stays an index lookup.
    and (p_document_id is null
      or (c.document_ref is not null and c.document_ref = p_document_id)
      or (c.op_target_id is not null and c.op_target_id = any (array(
        select v.id from app_public.document_variant v where v.document_id = p_document_id
        union all
        select t.id from app_private.content_tree_node t
        where t.tree in ('document', 'symbol') and t.document_id = p_document_id)))
      or (c.source = 'log' and c.target_kind in ('page', 'symbol', 'template', 'variant') and c.id = any (array(
        select d.audit_id from app_public.audit_content_node_detail d where d.document_id = p_document_id
        union all
        select d.audit_id from app_public.audit_template_detail d where d.document_id = p_document_id
        union all
        select d.audit_id from app_public.audit_variant_detail d where d.document_id = p_document_id))))
$$;

comment on function app_private.audit_event_matches(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz) is 'The timeline events matching the filters of `audit_events`, unordered. Requires the `audit_read` permission (raises otherwise).';


-- The detail lookup sits in the select list of the ordered subquery, which
-- Postgres evaluates after the sort and limit, so a page resolves names for
-- its own rows only.
create or replace function app_public.audit_events(
  p_actor_user_id text default null,
  p_target_kind app_public.audit_target_kind default null,
  p_action app_public.audit_event_action default null,
  p_target_id text default null,
  p_document_id uuid default null,
  p_publish_id uuid default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_sort app_public.audit_event_sort default 'occurred_at',
  p_desc boolean default true
) returns setof app_public.audit_event
language sql stable as $$
  select x.id, x.occurred_at, x.target_kind, x.action, x.audit_action, x.actor_user_id,
         nullif(x.actor_client_id, x.actor_user_id),
         (x.d).audit_id, (x.d).target_id, (x.d).name, (x.d).slug_path, (x.d).node_type, (x.d).document_id, (x.d).node_id,
         (x.d).variant_id, (x.d).asset_id, x.publish_id, (x.d).publish_operation_id, (x.d).history_id,
         (x.d).target_user_id, (x.d).target_client_id, (x.d).target_provider_id, (x.d).summary
  from (
    select c.id, c.occurred_at, c.target_kind, c.action, c.audit_action, c.actor_user_id, c.actor_client_id,
           c.publish_id, app_private.audit_event_detail_of(c.source, c.target_kind, c.row_id) as d
    from app_private.audit_event_matches(p_actor_user_id, p_target_kind, p_action, p_target_id, p_document_id, p_publish_id, p_from, p_to) c
    left join app_public.user_profile actor on p_sort = 'actor' and actor.id = c.actor_user_id
    order by
      case when p_sort = 'actor' and not p_desc then actor.name end asc nulls last,
      case when p_sort = 'actor' and p_desc then actor.name end desc nulls last,
      case when p_sort = 'target_kind' and not p_desc then c.target_kind end asc,
      case when p_sort = 'target_kind' and p_desc then c.target_kind end desc,
      case when p_sort = 'action' and not p_desc then c.action end asc,
      case when p_sort = 'action' and p_desc then c.action end desc,
      case when p_desc then c.occurred_at end desc,
      case when not p_desc then c.occurred_at end asc,
      -- A cancel event's id is a hash; its source row keeps it beside the creation it cancels.
      case when p_desc then c.row_id end desc,
      case when not p_desc then c.row_id end asc,
      case when p_desc then c.source = 'cancel' end desc,
      case when not p_desc then c.source = 'cancel' end asc
  ) x
$$;

comment on function app_public.audit_events(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz, app_public.audit_event_sort, boolean) is 'The audit timeline, newest first unless `pSort` and `pDesc` say otherwise; ties break on the source row in the same direction, a cancelled draft''s deletion counting as later than its creation. `pTargetId` also matches the consent events of a user. Every filter is optional; `pTo` is exclusive. `auditEventsCount` counts it. Requires the `audit_read` permission (raises otherwise).';

-- Counting the ordered timeline would merge-sort every event; this skips the order.
create or replace function app_public.audit_events_count(
  p_actor_user_id text default null,
  p_target_kind app_public.audit_target_kind default null,
  p_action app_public.audit_event_action default null,
  p_target_id text default null,
  p_document_id uuid default null,
  p_publish_id uuid default null,
  p_from timestamptz default null,
  p_to timestamptz default null
) returns integer
language sql stable as $$
  select count(*)::integer
  from app_private.audit_event_matches(p_actor_user_id, p_target_kind, p_action, p_target_id, p_document_id, p_publish_id, p_from, p_to)
$$;

comment on function app_public.audit_events_count(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz) is 'How many timeline events `auditEvents` returns for the same filters. Requires the `audit_read` permission (raises otherwise).';


create or replace function app_public.search_actors(p_query text default null)
returns setof app_public.user_profile
language sql stable security definer set search_path = pg_catalog, public as $$
  select p.*
  from app_auth."user" u
  join app_public.user_profile p on p.id = u.id
  where app_private.require_permission('audit_read')
    and (p_query is null or p_query = ''
      or (app_private.search_vector(u.name) || app_private.search_vector(u.email::text)) @@ app_private.prefix_search_query(p_query))
  order by u.name, u.id;
$$;

comment on function app_public.search_actors(text) is 'People and machine clients that can appear as an audit actor, matched by the start of their name or email words; includes banned users and deleted clients. Requires the `audit_read` permission (raises otherwise).';

grant execute on function app_public.search_actors(text) to ":DB_ROLE_USER";

-- Function privileges inside a view are checked as the caller.
grant execute on function app_private.audit_event_action(app_public.audit_action) to ":DB_ROLE_USER";
grant execute on function app_private.admin_audit_target_kind(app_public.audit_action) to ":DB_ROLE_USER";
grant execute on function app_private.publish_op_event_action(app_public.publish_op_kind) to ":DB_ROLE_USER";
grant execute on function app_private.audit_log_target_kind(app_public.audit_entity_type, app_public.audit_action) to ":DB_ROLE_USER";
grant execute on function app_private.publish_tree_target_kind(app_public.publish_tree_kind) to ":DB_ROLE_USER";
grant execute on function app_private.audit_event_detail_of(text, app_public.audit_target_kind, uuid) to ":DB_ROLE_USER";
grant select on app_private.audit_event_core to ":DB_ROLE_USER";

grant execute on function app_public.audit_event_actor(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_via_client(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_page_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_symbol_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_template_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_asset_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_asset(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_variant(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_publish_detail(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_target_user(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_publish_operation(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_private.audit_event_matches(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz) to ":DB_ROLE_USER";
grant execute on function app_public.audit_events(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz, app_public.audit_event_sort, boolean) to ":DB_ROLE_USER";
grant execute on function app_public.audit_events_count(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz) to ":DB_ROLE_USER";
