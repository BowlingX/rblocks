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
    when 'ASSET_CREATED' then 'created'
    when 'ASSET_UPDATED' then 'updated'
    when 'ASSET_MOVED' then 'moved'
    when 'ASSET_RENAMED' then 'renamed'
    when 'ASSET_DELETED' then 'deleted'
    when 'ASSET_UPLOADED' then 'uploaded'
    when 'ASSET_METADATA_UPDATED' then 'updated'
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
    when p in ('USER_INVITED', 'INVITE_RESENT', 'INVITE_REVOKED', 'USER_ROLE_CHANGED',
               'USER_BANNED', 'USER_UNBANNED', 'USER_SESSIONS_REVOKED', 'USER_DELETED') then 'user'
    when p in ('IDENTITY_PROVIDER_CREATED', 'IDENTITY_PROVIDER_UPDATED', 'IDENTITY_PROVIDER_DELETED') then 'identity_provider'
    when p = 'AUTH_SETTINGS_UPDATED' then 'auth_settings'
    else 'oauth_client'
  end::app_public.audit_target_kind
$$;

-- Each arm is one plain table with only the sort and filter columns, so a page
-- merges the per-arm indexes; the lateral resolves the rest for returned rows.
create or replace view app_public.audit_event as
select s.id, s.occurred_at, s.target_kind, s.action, s.audit_action, s.actor_user_id,
       d.audit_id, d.target_id, d.name, d.slug_path, d.node_type, d.document_id, d.node_id,
       d.variant_id, d.asset_id, s.publish_id, d.publish_operation_id, d.history_id,
       d.target_user_id, d.target_client_id, d.target_provider_id, d.summary
from (
  select 'log'::text as source,
         case l.entity_type
           when 'admin' then app_private.admin_audit_target_kind(l.action)
           else l.entity_type::text::app_public.audit_target_kind
         end as target_kind,
         l.id, l.created_at as occurred_at, l.user_id as actor_user_id,
         l.action as audit_action, app_private.audit_event_action(l.action) as action,
         l.entity_id, case when l.entity_type = 'publish' then l.entity_id end as publish_id,
         null::app_public.publish_op_kind as operation, null::app_public.publish_op_status as status,
         null::uuid as op_target_id, null::jsonb as payload, null::jsonb as before_tree_state,
         null::jsonb as deleted_subtree_snapshot, null::jsonb as expected_prior_state,
         null::timestamptz as drafted_at, false as draft
  from app_public.audit_log l
  union all
  select 'tree', case po.tree when 'document' then 'page' else 'symbol' end::app_public.audit_target_kind,
         po.id, po.created_at, po.created_by, null, app_private.publish_op_event_action(po.operation),
         null, po.publish_id, po.operation, po.status, po.target_id, po.payload, po.before_tree_state,
         po.deleted_subtree_snapshot, po.expected_prior_state, null, po.status <> 'applied'
  from app_public.publish_operation po
  union all
  select 'cancel', case po.tree when 'document' then 'page' else 'symbol' end::app_public.audit_target_kind,
         md5(po.id::text || ':deleted')::uuid, (po.payload->>'deleted_at')::timestamptz,
         nullif(po.payload->>'deleted_by', ''), null, 'deleted',
         null, po.publish_id, po.operation, po.status, po.target_id, po.payload, null, null, null, null, true
  from app_public.publish_operation po
  union all
  select 'content', case po.tree when 'document' then 'page' else 'symbol' end::app_public.audit_target_kind,
         po.id, po.applied_at, po.created_by, null, app_private.publish_op_event_action(po.operation),
         null, po.publish_id, po.operation, po.status, po.target_id, null, null, null, null, po.created_at, false
  from app_public.publish_operation po
) s
left join lateral (
  select s.id as audit_id, s.entity_id::text as target_id,
         coalesce(nullif(d.name, ''), d.slug) as name, d.slug_path, d.node_type, d.document_id,
         s.entity_id as node_id, null::uuid as variant_id, null::uuid as asset_id,
         null::uuid as publish_operation_id, null::uuid as history_id,
         null::text as target_user_id, null::text as target_client_id, null::text as target_provider_id,
         jsonb_strip_nulls(jsonb_build_object('previousSlugPath', d.old_slug_path, 'parentId', d.parent_id)) as summary
  from app_public.audit_template_detail d
  where s.source = 'log' and s.target_kind = 'template' and d.audit_id = s.id
  union all
  select s.id, s.entity_id::text, coalesce(nullif(d.name, ''), d.slug), d.slug_path, d.node_type, null,
         case when s.audit_action in ('ASSET_UPLOADED', 'ASSET_METADATA_UPDATED') then null else s.entity_id end,
         null, d.asset_id, null, null, null, null, null,
         jsonb_strip_nulls(jsonb_build_object('previousSlugPath', d.old_slug_path, 'parentId', d.parent_id))
  from app_public.audit_asset_detail d
  where s.source = 'log' and s.target_kind = 'asset' and d.audit_id = s.id
  union all
  select s.id, s.entity_id::text, d.display_name, null, null, d.document_id, null, s.entity_id, null, null, null, null, null, null,
         jsonb_strip_nulls(jsonb_build_object(
           'startAt', d.start_at, 'endAt', d.end_at, 'orderIndex', d.order_index,
           'previousDisplayName', d.old_display_name, 'previousStartAt', d.old_start_at,
           'previousEndAt', d.old_end_at, 'previousOrderIndex', d.old_order_index))
  from app_public.audit_variant_detail d
  where s.source = 'log' and s.target_kind = 'variant' and d.audit_id = s.id
  union all
  select s.id, s.entity_id::text, nullif(d.comment, ''), null, null, null, null, null, null, null, null, null, null, null,
         jsonb_build_object(
           'opCount', d.op_count, 'appliedCount', d.applied_count, 'failedCount', d.failed_count,
           'skippedCount', d.skipped_count, 'affectedDocCount', cardinality(d.affected_docs), 'contributors', d.contributors)
  from app_public.audit_publish_detail d
  where s.source = 'log' and s.target_kind = 'publish' and d.audit_id = s.id
  union all
  select s.id, coalesce(d.target_client_id, d.target_user_id, d.target_provider_id),
         case
           when d.target_client_id is not null then coalesce(c.name, d.target_client_id)
           when d.target_user_id is not null then coalesce(u.name, d.detail->>'name', d.detail->>'email', d.target_user_id)
           when d.target_provider_id is not null then coalesce(p."displayName", d.target_provider_id)
         end,
         null, null, null, null, null, null, null, null,
         d.target_user_id, d.target_client_id, d.target_provider_id,
         coalesce(d.detail, '{}'::jsonb)
           || jsonb_strip_nulls(jsonb_build_object('email', coalesce(u.email, d.detail->>'email')))
  from app_public.audit_admin_detail d
  left join app_auth."user" u on u.id = d.target_user_id
  left join app_auth."oauthClient" c on c."clientId" = d.target_client_id
  left join app_auth."ssoProvider" p on p."providerId" = d.target_provider_id
  where s.source = 'log' and s.target_kind in ('user', 'oauth_client', 'identity_provider', 'auth_settings') and d.audit_id = s.id
  union all
  -- Tree ops: the live node first, then the op's own snapshots of a deleted one.
  select apd.audit_id, s.op_target_id::text,
         coalesce(nullif(n.name, ''), nullif(s.payload->>'name', ''), nullif(s.before_tree_state->>'name', ''),
                  nullif(s.deleted_subtree_snapshot->0->'tree_row'->>'name', ''), nullif(s.expected_prior_state->>'name', ''),
                  n.slug, s.payload->>'slug', s.expected_prior_state->>'slug'),
         coalesce(n.slug_path, s.deleted_subtree_snapshot->0->'tree_row'->>'slug_path', s.payload->>'slug', s.expected_prior_state->>'slug'),
         coalesce(n.node_type, s.payload->>'node_type', s.before_tree_state->>'node_type',
                  s.deleted_subtree_snapshot->0->'tree_row'->>'node_type', s.expected_prior_state->>'node_type'),
         coalesce(n.document_id, nullif(s.payload->>'document_id', '')::uuid, nullif(s.before_tree_state->>'document_id', '')::uuid,
                  nullif(s.expected_prior_state->>'document_id', '')::uuid),
         s.op_target_id, null, null, s.id, null, null, null, null,
         jsonb_strip_nulls(jsonb_build_object(
           'newSlug', s.payload->>'new_slug', 'previousSlug', s.expected_prior_state->>'slug',
           'newParentId', s.payload->>'new_parent_id', 'previousParentId', s.expected_prior_state->>'parent_id',
           'draft', case when s.draft then true end))
  from (select 1) x
  left join app_public.audit_publish_detail apd on apd.publish_id = s.publish_id
  left join lateral (
    select t.name, t.slug, t.slug_path, t.node_type::text as node_type, t.document_id
    from app_public.document_tree t where s.target_kind = 'page' and t.id = s.op_target_id
    union all
    select t.name, t.slug, t.slug_path, t.node_type::text, t.document_id
    from app_public.symbol_tree t where s.target_kind = 'symbol' and t.id = s.op_target_id
  ) n on true
  where s.source = 'tree'
  union all
  select null, s.op_target_id::text, coalesce(nullif(s.payload->>'name', ''), s.payload->>'slug'), s.payload->>'slug',
         s.payload->>'node_type', nullif(s.payload->>'document_id', '')::uuid,
         s.op_target_id, null, null, s.id, null, null, null, null, jsonb_build_object('draft', true)
  where s.source = 'cancel'
  union all
  select apd.audit_id, s.op_target_id::text,
         coalesce(nullif(n.name, ''), n.slug, nullif(dn.state->>'name', ''), dn.state->>'slug'),
         coalesce(n.slug_path, dn.state->>'slug_path', dn.state->>'slug'),
         coalesce(n.node_type, dn.state->>'node_type'),
         coalesce(v.document_id, h.document_id, n.document_id),
         coalesce(n.id, dn.target_id), s.op_target_id, null, s.id, h.id, null, null, null,
         jsonb_build_object('draftedAt', s.drafted_at)
  from (select 1) x
  left join app_public.audit_publish_detail apd on apd.publish_id = s.publish_id
  left join app_public.document_variant v on v.id = s.op_target_id
  left join lateral (
    select t.id, t.name, t.slug, t.slug_path, t.node_type::text as node_type, t.document_id
    from app_public.document_tree t where s.target_kind = 'page' and t.document_id = v.document_id
    union all
    select t.id, t.name, t.slug, t.slug_path, t.node_type::text, t.document_id
    from app_public.symbol_tree t where s.target_kind = 'symbol' and t.document_id = v.document_id
    order by 1 limit 1
  ) n on true
  left join lateral (
    select h.id, h.document_id from app_public.document_publish_history h
    where h.publish_id = s.publish_id and h.variant_id = s.op_target_id
    order by h.created_at desc, h.id desc limit 1
  ) h on true
  -- A deleted node keeps its last state in the trash.
  left join lateral (
    select po.target_id, coalesce(po.deleted_subtree_snapshot->0->'tree_row', po.expected_prior_state) as state
    from app_public.publish_operation po
    where n.id is null and po.operation = 'delete' and po.status = 'applied'
      and po.expected_prior_state->>'document_id' = v.document_id::text
    order by po.publish_id desc, po.id desc limit 1
  ) dn on true
  where s.source = 'content'
) d on true
-- Arm predicates live here, pushed down by the planner, so the union stays a
-- merge of plain index scans.
where app_private.require_permission('audit_read')
  and (s.source <> 'tree' or (
    s.operation not in ('publish_content', 'unpublish') and s.status <> 'failed'
    and (s.status <> 'skipped' or (s.operation = 'add' and s.payload ? 'deleted_at'))))
  and (s.source <> 'cancel' or (s.operation = 'add' and s.status = 'skipped' and s.payload ? 'deleted_at'))
  and (s.source <> 'content' or (s.operation in ('publish_content', 'unpublish') and s.status = 'applied'));

comment on view app_public.audit_event is E'@interface mode:single type:target_kind\n@type page name:AuditPageEvent attributes:document_id,node_id,slug_path,node_type,variant_id,publish_id,publish_operation_id,history_id\n@type symbol name:AuditSymbolEvent attributes:document_id,node_id,slug_path,node_type,variant_id,publish_id,publish_operation_id,history_id\n@type variant name:AuditVariantEvent attributes:document_id,variant_id\n@type template name:AuditTemplateEvent attributes:document_id,node_id,slug_path,node_type\n@type asset name:AuditAssetEvent attributes:asset_id,node_id,slug_path,node_type\n@type publish name:AuditPublishEvent attributes:publish_id\n@type user name:AuditUserEvent attributes:target_user_id\n@type oauth_client name:AuditOauthClientEvent attributes:target_client_id,target_user_id\n@type identity_provider name:AuditIdentityProviderEvent attributes:target_provider_id\n@type auth_settings name:AuditAuthSettingsEvent\n@primaryKey id\n@behavior -insert -update -delete -query:resource:list -query:resource:connection -query:resource:single\nOne entry of the unified audit timeline: `AuditLog` rows plus page and symbol changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`.';
comment on column app_public.audit_event.id is 'The `AuditLog` row id, or the `PublishOperation` id for page and symbol events.';
comment on column app_public.audit_event.occurred_at is 'When the change took effect.';
comment on column app_public.audit_event.audit_action is 'The underlying `AuditLog` action. Null for page and symbol events, which have no audit row of their own.';
comment on column app_public.audit_event.actor_user_id is 'Who performed the action. Null for system actions and the ops CLI.';
comment on column app_public.audit_event.audit_id is 'The `AuditLog` row backing this event; for page and symbol events the row of the publish that applied them. Null while unpublished and once that row was pruned.';
comment on column app_public.audit_event.target_id is 'Id of the affected entity, whatever its kind: a tree node, variant, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings.';
comment on column app_public.audit_event.name is 'Display name of the target at the time of the event: the node or variant name, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known.';
comment on column app_public.audit_event.slug_path is 'Slug path of the tree node at the time of the event. Null for folders without one and once nothing is known.';
comment on column app_public.audit_event.node_type is '`folder` or the tree''s leaf kind (`document`, `symbol`, `template`, `asset`).';
comment on column app_public.audit_event.document_id is 'The affected document. Null once nothing is known.';
comment on column app_public.audit_event.node_id is 'The affected tree node. Null for content-only events on documents whose node is gone, and for asset upload and metadata events.';
comment on column app_public.audit_event.variant_id is 'The affected variant: the changed variant for variant events, the published or unpublished variant for content events. Null for tree events.';
comment on column app_public.audit_event.asset_id is 'The affected asset. Null for folders.';
comment on column app_public.audit_event.publish_id is 'The publish this event belongs to.';
comment on column app_public.audit_event.publish_operation_id is 'The publish operation behind a page or symbol event.';
comment on column app_public.audit_event.history_id is 'The `DocumentPublishHistory` row written by a content event. Null for tree events and once the row was pruned.';
comment on column app_public.audit_event.target_user_id is 'The affected user; for consent events the consenting user.';
comment on column app_public.audit_event.target_client_id is 'The affected OAuth client.';
comment on column app_public.audit_event.target_provider_id is 'The affected identity provider.';
comment on column app_public.audit_event.summary is 'Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user''s `email` (kept after the user is gone), or `draft` for tree edits not applied yet.';

create or replace function app_public.audit_event_actor(e app_public.audit_event)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = e.actor_user_id;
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
comment on function app_public.audit_event_page_node(app_public.audit_event) is 'The live page tree node of a page event. Null once the node was deleted.';
comment on function app_public.audit_event_symbol_node(app_public.audit_event) is 'The live symbol tree node of a symbol event. Null once the node was deleted.';
comment on function app_public.audit_event_template_node(app_public.audit_event) is 'The live template tree node of a template event. Null once the node was deleted.';
comment on function app_public.audit_event_asset_node(app_public.audit_event) is 'The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted.';
comment on function app_public.audit_event_asset(app_public.audit_event) is 'The asset of an asset event. Null for folders and once the asset was purged.';
comment on function app_public.audit_event_variant(app_public.audit_event) is 'The variant of a variant or content event. Null once the variant was deleted.';
comment on function app_public.audit_event_publish_operation(app_public.audit_event) is 'The applied publish operation behind a page or symbol event. Null for other events.';
comment on function app_public.audit_event_publish_detail(app_public.audit_event) is 'The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned.';
comment on function app_public.audit_event_target_user(app_public.audit_event) is 'The affected user of a user or consent event. Null once the user was deleted.';

-- Plain SQL (no security definer, no search_path) so the planner inlines it;
-- the default sort then merges the per-arm indexes, the others sort everything.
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
  select e.*
  from app_public.audit_event e
  left join app_public.user_profile actor on p_sort = 'actor' and actor.id = e.actor_user_id
  where app_private.require_permission('audit_read')
    and (p_actor_user_id is null or e.actor_user_id = p_actor_user_id)
    and (p_target_kind is null or e.target_kind = p_target_kind)
    and (p_action is null or e.action = p_action)
    and (p_target_id is null or e.target_id = p_target_id)
    and (p_document_id is null or e.document_id = p_document_id)
    and (p_publish_id is null or e.publish_id = p_publish_id)
    and (p_from is null or e.occurred_at >= p_from)
    and (p_to is null or e.occurred_at < p_to)
  order by
    case when p_sort = 'actor' and not p_desc then actor.name end asc nulls last,
    case when p_sort = 'actor' and p_desc then actor.name end desc nulls last,
    case when p_sort = 'target_kind' and not p_desc then e.target_kind end asc,
    case when p_sort = 'target_kind' and p_desc then e.target_kind end desc,
    case when p_sort = 'action' and not p_desc then e.action end asc,
    case when p_sort = 'action' and p_desc then e.action end desc,
    case when p_desc then e.occurred_at end desc,
    case when not p_desc then e.occurred_at end asc,
    e.id desc
$$;

comment on function app_public.audit_events(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz, app_public.audit_event_sort, boolean) is 'The audit timeline, newest first unless `pSort` and `pDesc` say otherwise; ties break on the event id. Every filter is optional; `pTo` is exclusive. Requires the `audit_read` permission (raises otherwise).';

-- Function privileges inside a view are checked as the caller.
grant execute on function app_private.audit_event_action(app_public.audit_action) to ":DB_ROLE_USER";
grant execute on function app_private.admin_audit_target_kind(app_public.audit_action) to ":DB_ROLE_USER";
grant execute on function app_private.publish_op_event_action(app_public.publish_op_kind) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_actor(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_page_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_symbol_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_template_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_asset_node(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_asset(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_variant(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_publish_detail(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_target_user(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_event_publish_operation(app_public.audit_event) to ":DB_ROLE_USER";
grant execute on function app_public.audit_events(text, app_public.audit_target_kind, app_public.audit_event_action, text, uuid, uuid, timestamptz, timestamptz, app_public.audit_event_sort, boolean) to ":DB_ROLE_USER";
