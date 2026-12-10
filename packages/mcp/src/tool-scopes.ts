import { uniqBy } from 'es-toolkit'

import {
  ASSET_WRITE_SCOPE,
  AUDIT_READ_SCOPE,
  CONTENT_WRITE_SCOPE,
  type McpScope,
  USER_MANAGE_SCOPE,
} from './scopes.js'
import { TREE_KINDS, TREES } from './tools/trees/descriptors.js'

/** Scopes a tool needs beyond the endpoint's; an unlisted tool needs none. */
const TOOL_SCOPES: Readonly<Record<string, readonly McpScope[]>> = {
  create_document: [CONTENT_WRITE_SCOPE],
  create_variant: [CONTENT_WRITE_SCOPE],
  update_variant: [CONTENT_WRITE_SCOPE],
  edit_document: [CONTENT_WRITE_SCOPE],
  create_collection_items: [CONTENT_WRITE_SCOPE],
  patch_collection_item: [CONTENT_WRITE_SCOPE],
  delete_collection_item: [CONTENT_WRITE_SCOPE],
  restore_collection_item: [CONTENT_WRITE_SCOPE],
  purge_collection_items: [CONTENT_WRITE_SCOPE],
  move_collection_item: [CONTENT_WRITE_SCOPE],
  publish_collection_item: [CONTENT_WRITE_SCOPE],
  unpublish_collection_item: [CONTENT_WRITE_SCOPE],
  upload_asset: [ASSET_WRITE_SCOPE],
  finish_asset_upload: [ASSET_WRITE_SCOPE],
  update_asset: [ASSET_WRITE_SCOPE],
  list_users: [USER_MANAGE_SCOPE],
  invite_user: [USER_MANAGE_SCOPE],
  set_user_role: [USER_MANAGE_SCOPE],
  list_audit_log: [AUDIT_READ_SCOPE],
}

const TREE_WRITE_SCOPES = {
  content: CONTENT_WRITE_SCOPE,
  asset: ASSET_WRITE_SCOPE,
}

const TREE_READ_ACTIONS = new Set<unknown>(['list', 'trash'])

function manageTreeScopes(args: Record<string, unknown> | undefined) {
  const tree = TREE_KINDS.find((kind) => kind === args?.['tree'])
  if (!tree || TREE_READ_ACTIONS.has(args?.['action'])) return []
  return [TREE_WRITE_SCOPES[TREES[tree].scope]]
}

/** What a call needs beyond the endpoint's scopes. */
export function requiredScopes(
  name: string,
  args: Record<string, unknown> | undefined,
) {
  return name === 'manage_tree'
    ? manageTreeScopes(args)
    : (TOOL_SCOPES[name] ?? [])
}

/** Whether `scopes` reach the tool; `manage_tree` reads a tree and its trash without more and asks per tree when it writes. */
export function coversTool(name: string, scopes: ReadonlySet<string>) {
  return (TOOL_SCOPES[name] ?? []).every((scope) => scopes.has(scope))
}

/** SEP-1488 `securitySchemes` (draft; ChatGPT reads this `_meta` mirror). */
export function securitySchemesFor(name: string, required: readonly string[]) {
  const extras =
    name === 'manage_tree'
      ? [[], ...Object.values(TREE_WRITE_SCOPES).map((scope) => [scope])]
      : [TOOL_SCOPES[name] ?? []]
  const schemes = extras.map((scopes) =>
    Array.from(new Set(required).union(new Set(scopes))),
  )
  return uniqBy(schemes, (scopes) => scopes.join(' ')).map((scopes) => ({
    type: 'oauth2',
    scopes,
  }))
}
