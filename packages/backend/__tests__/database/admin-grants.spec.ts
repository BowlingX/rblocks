import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

import { config } from '#config.js'

import { withRootDb } from '../helpers/pg-session.js'

/**
 * Every `app_private` routine an API session may call. Adding a name here means
 * accepting that `app_user` or `app_anon` can call it directly, whatever guards
 * the surrounding `app_public` entry point applies.
 */
const API_REACHABLE = [
  'item_live_data',
  'add_document_node_impl',
  'add_document_node_with_id_impl',
  'add_tree_node_impl',
  'add_tree_node_with_id_impl',
  'admin_audit_target_kind',
  'append_to_current_publish',
  'apply_collection_ops',
  'apply_publish_op',
  'apply_publish_ops',
  'apply_publish_content',
  'apply_tree_op',
  'apply_tree_ops',
  'apply_unpublish',
  'assert_asset_linkable',
  'assert_content_write',
  'assert_permission',
  'assert_publisher',
  'asset_delivery',
  'audit_admin',
  'audit_event_action',
  'audit_event_detail_of',
  'audit_event_matches',
  'audit_log_target_kind',
  'avatar_storage_key',
  'baseline_variant_id',
  'begin_asset_replacement',
  'begin_asset_upload',
  'begin_collection_items',
  'begin_collection_patch',
  'begin_user_asset_upload',
  'can_read_content',
  'collection_path_ids',
  'collection_referrer_ids',
  'collection_title_field',
  'collection_write_schema',
  'compose_document_slug_path',
  'compose_document_slug_prefix',
  'compose_published_slug_path',
  'compose_published_slug_prefix',
  'consume_invite_tokens',
  'create_document_node',
  'current_actor_json',
  'delete_tree_node_impl',
  'document_item_of',
  'document_variant_pick',
  'duplicate_tree_node_impl',
  'ensure_published_folder_ancestors',
  'expand_jsonpath',
  'expire_asset_upload',
  'fail_asset_upload',
  'finish_publish',
  'finish_user_asset_upload',
  'get_asset_download_info',
  'get_asset_render_info',
  'get_asset_upload_info',
  'get_asset_version_download_info',
  'get_or_create_current_publish',
  'keeps_sign_in_method',
  'list_pending_publish_ops',
  'mark_asset_uploaded',
  'mark_op_applied',
  'mark_op_failed',
  'mark_variant_refs_stale',
  'move_document_node_impl',
  'move_tree_node_impl',
  'move_tree_node_relative_impl',
  'oauth_client_kind',
  'oauth_client_session_handoff',
  'own_session_user_id',
  'password_sign_in_blockers',
  'pending_collection_op',
  'prefix_conjunction',
  'prefix_search_query',
  'pick_keys',
  'public_collection_ids',
  'readable_collection',
  'publish_op_event_action',
  'publish_tree_target_kind',
  'recompute_published_subtree',
  'rename_document_node_slug_impl',
  'rename_tree_node_slug_impl',
  'reorder_tree_node_impl',
  'require_permission',
  'restore_deleted_node_impl',
  'retry_asset_processing',
  'search_normalize',
  'search_vector',
  'set_asset_multipart_id',
  'slugify',
  'start_applying_publish',
  'sync_index_spec',
  'sync_variant_refs',
  'template_seed',
  'update_tree_node_impl',
  'upsert_published_tree_for_document',
  'user_has_sign_in_method',
  'user_is_banned',
  'write_collection_items',
  'write_publish_audit',
]

/** Every `app_public` routine an anonymous session may call. */
const ANON_REACHABLE = [
  'current_actor_kind',
  'current_client_id',
  'current_user_email',
  'current_user_id',
  'current_user_name',
  'current_user_permissions',
  'current_user_role',
  'has_permission',
  'is_authenticated',
  'login_options',
  'public_identity_providers',
]

interface RoutineRow {
  name: string
  reachable: boolean
  anonymous: boolean
  public: boolean
}

/**
 * `granted` separates a deliberate grant from the execute Postgres hands to
 * public on every new routine, which `90-private-execute.sql` sweeps away.
 */
const ROUTINES = `select
     p.proname as name,
     has_function_privilege($1, p.oid, 'execute')
       or has_function_privilege($2, p.oid, 'execute') as reachable,
     has_function_privilege($2, p.oid, 'execute') as anonymous,
     has_function_privilege('public', p.oid, 'execute') as public
   from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = $3`

const readRoutines = (
  client: import('pg').PoolClient,
  schema = 'app_private',
) =>
  client.query<RoutineRow>(ROUTINES, [
    config.DB_ROLE_USER,
    config.DB_ROLE_ANON,
    schema,
  ])

test('only the allowlisted app_private routines are reachable from an API session', () =>
  withRootDb(async (client) => {
    const { rows } = await readRoutines(client)

    expect(rows.length).toBeGreaterThan(API_REACHABLE.length)
    expect(
      rows
        .filter((row) => row.reachable)
        .map((row) => row.name)
        .toSorted(),
    ).toEqual(API_REACHABLE.toSorted())
  }))

test('nothing in app_private is left on the public execute default', () =>
  withRootDb(async (client) => {
    const { rows } = await readRoutines(client)

    expect(rows.filter((row) => row.public).map((row) => row.name)).toEqual([])
  }))

test('only the allowlisted app_public routines are reachable anonymously', () =>
  withRootDb(async (client) => {
    const { rows } = await readRoutines(client, 'app_public')

    expect(
      rows
        .filter((row) => row.anonymous)
        .map((row) => row.name)
        .toSorted(),
    ).toEqual(ANON_REACHABLE.toSorted())
  }))

const SRC = join(import.meta.dirname, '../../src')

/** The worker connects as the owner, so its private calls need no grant. */
function privateCallsFromTheClientPool() {
  const names = new Set<string>()
  for (const file of readdirSync(SRC, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.ts') || file.startsWith('worker')) continue
    const source = readFileSync(join(SRC, file), 'utf8')
    for (const [, name] of source.matchAll(/app_private\.(\w+)\(/gu)) {
      names.add(name!)
    }
  }
  return [...names]
}

test('every app_private routine the server calls through its pools runs as the backend client role', () =>
  withRootDb(async (client) => {
    const names = privateCallsFromTheClientPool()
    const { rows } = await client.query<{ name: string }>(
      `select distinct p.proname as name
         from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'app_private'
          and p.proname = any($2::text[])
          and not has_function_privilege($1, p.oid, 'execute')`,
      [process.env['DB_ROLE_CLIENT'], names],
    )

    expect(names.length).toBeGreaterThan(0)
    expect(rows.map((row) => row.name)).toEqual([])
  }))

test('a routine created later starts without the public execute default', () =>
  withRootDb(async (client) => {
    await client.query(`
      create function app_private.later_routine() returns int language sql as 'select 1';
      create function app_public.later_routine() returns int language sql as 'select 1';
    `)
    const inPrivate = await readRoutines(client)
    const inPublic = await readRoutines(client, 'app_public')
    const later = [...inPrivate.rows, ...inPublic.rows].filter(
      (row) => row.name === 'later_routine',
    )

    expect(later).toEqual([
      {
        name: 'later_routine',
        reachable: false,
        anonymous: false,
        public: false,
      },
      {
        name: 'later_routine',
        reachable: true,
        anonymous: false,
        public: false,
      },
    ])
  }))

test('every security definer routine pins its search_path', () =>
  withRootDb(async (client) => {
    const { rows } = await client.query<{ routine: string }>(
      `select p.oid::regprocedure::text as routine
         from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('app_public', 'app_private', 'app_auth')
          and p.prosecdef
          and not exists (
            select 1 from unnest(p.proconfig) as setting
            where setting like 'search_path=%'
          )`,
    )

    expect(rows).toEqual([])
  }))

const CONTENT_TABLES = [
  'asset_tree',
  'document_tree',
  'document_variant',
  'symbol_tree',
  'template_tree',
]

test('an API session writes content tables only through the draft columns', () =>
  withRootDb(async (client) => {
    const { rows } = await client.query<{ privilege: string }>(
      `select format('%s %s.%s', lower(privilege_type), table_name, column_name) as privilege
         from information_schema.column_privileges
        where grantee = $1
          and table_schema = 'app_public'
          and table_name = any($2::text[])
          and privilege_type <> 'SELECT'
        union all
       select format('%s %s', lower(privilege_type), table_name)
         from information_schema.table_privileges
        where grantee = $1
          and table_schema = 'app_public'
          and table_name = any($2::text[])
          and privilege_type <> 'SELECT'`,
      [config.DB_ROLE_USER, CONTENT_TABLES],
    )

    expect(rows.map((row) => row.privilege).toSorted()).toEqual([
      'update document_variant.content_hash',
      'update document_variant.current_content',
      'update document_variant.current_metadata',
      'update document_variant.data',
      'update document_variant.updated_at',
    ])
  }))
