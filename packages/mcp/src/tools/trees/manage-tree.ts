import {
  nextOrderIndex,
  orderIndexAfter,
  orderIndexBetween,
} from '@rblocks/core/cms/tree-order'
import { TREE_ICON_KEYS } from '@rblocks/core/internal/cms/tree-core/tree-icon-keys.js'
import { isUuid } from '@rblocks/core/utils/uuid'
import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { jsonResult, ToolError } from '#tools/result.js'
import {
  HOMEPAGE_SLUG_RULE,
  pageSlugSchema,
  SLUG_DESCRIPTION,
} from '#tools/slug.js'
import { STAMP_NOTE } from '#tools/stamps.js'

import type { TreeName, TreeRow } from './descriptors.js'

import { projectRows, TREE_KINDS, TREES, TreeRowSchema } from './descriptors.js'

const DESCRIPTION = [
  'Read and restructure the page, symbol, template and asset trees. `list`',
  'reports a tree and is the only way to discover folder ids; the rest move,',
  'rename, re-slug, set icons, duplicate, delete and create folders, addressing',
  'a node by row id or slug path (`/` is the homepage). `move` takes a `parent`',
  '(omit to keep, null for the root) and optionally `before` or `after` a sibling.',
  'A root page with an empty slug is the homepage (`/`); there is at most one and',
  'nothing can be nested under it. `duplicate` copies a page, symbol or template',
  'next to the original with a derived `-copy` slug.',
  'A new slug reaches the live URL only when someone publishes. Page-tree',
  "folders take a `name` but no `slug` and leave a page's path single-segment;",
  'folders in the other trees take a slug that is part of the path; renaming',
  'an asset folder also re-derives its slug from the new name.',
  '`delete` removes a node and everything under it; without `confirm` it only',
  'reports what would go. Structural changes queue a publish operation, as the',
  'editor does.',
  STAMP_NOTE,
].join(' ')

const InputSchema = z.object({
  tree: z.enum(TREE_KINDS).describe('Which tree to act on.'),
  action: z
    .enum([
      'list',
      'move',
      'rename',
      'rename_slug',
      'set_icon',
      'duplicate',
      'delete',
      'create_folder',
    ])
    .describe('What to do. Each uses a different subset of the fields below.'),
  node: z
    .string()
    .optional()
    .describe(
      'Row id or slug path of the node to act on. Required except for `list` and `create_folder`.',
    ),
  parent: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Folder for `move`, `create_folder` and `list`; null is the root, omitted on `move` keeps the current parent.',
    ),
  before: z
    .string()
    .optional()
    .describe('Place the moved node directly before this sibling.'),
  after: z
    .string()
    .optional()
    .describe('Place the moved node directly after this sibling.'),
  name: z
    .string()
    .optional()
    .describe('Display name, for `rename` and `create_folder`.'),
  slug: pageSlugSchema
    .optional()
    .describe(
      `For \`rename_slug\`, and optionally for \`create_folder\` outside the page tree (derived from \`name\` when omitted). ${SLUG_DESCRIPTION} An empty slug is only valid for a root page and makes it the homepage.`,
    ),
  icon: z
    .enum(TREE_ICON_KEYS)
    .nullable()
    .optional()
    .describe(
      'For `set_icon`: the editor tree icon of a page, symbol, template or folder; null restores the default.',
    ),
  confirm: z
    .boolean()
    .optional()
    .describe('Required to actually perform a `delete`.'),
})

export type ManageTreeInput = z.infer<typeof InputSchema>

const TreeSchema = z.enum(TREE_KINDS)

const ActedOnSchema = z.object({ tree: TreeSchema, nodeId: z.string() })

const DeletedSchema = ActedOnSchema.extend({
  action: z.literal('delete'),
  confirmed: z.boolean(),
})

const OutputSchema = z.union([
  z.object({ tree: TreeSchema, nodes: z.array(TreeRowSchema) }),
  ActedOnSchema.extend({
    action: z.literal('move'),
    parentId: z.string().nullable(),
  }),
  ActedOnSchema.extend({ action: z.literal('rename'), name: z.string() }),
  ActedOnSchema.extend({
    action: z.literal('rename_slug'),
    slug: z.string(),
    note: z.string(),
  }),
  ActedOnSchema.extend({
    action: z.literal('set_icon'),
    icon: z.string().nullable(),
  }),
  ActedOnSchema.extend({
    action: z.literal('duplicate'),
    sourceId: z.string(),
    slug: z.string(),
    slugPath: z.string(),
    note: z.string(),
  }),
  ActedOnSchema.extend({
    action: z.literal('create_folder'),
    name: z.string(),
    parentId: z.string().nullable(),
  }),
  DeletedSchema.extend({
    wouldDelete: z.number().describe('Set when nothing was deleted yet.'),
    slugPaths: z.array(z.string()),
    hint: z.string(),
  }),
  DeletedSchema.extend({ deleted: z.number() }),
])

type ManageTreeOutput = z.infer<typeof OutputSchema>

function requireField<K extends keyof ManageTreeInput>(
  input: ManageTreeInput,
  field: K,
): NonNullable<ManageTreeInput[K]> {
  const value = input[field]
  if (value === undefined || value === null || value === '') {
    throw new ToolError(
      `\`${field}\` is required for action "${input.action}".`,
    )
  }
  return value as NonNullable<ManageTreeInput[K]>
}

const noNode = (reference: string) =>
  new ToolError(
    `No node "${reference}" in this tree. Call this tool with "action": "list" to see it.`,
  )

function findRow(rows: readonly TreeRow[], reference: string): TreeRow {
  const slugPath = reference.replaceAll(/^\/+|\/+$/gu, '')
  const match =
    rows.find((row) => row.nodeId === reference) ??
    rows.find((row) => row.slugPath === slugPath)
  if (match) return match
  throw noNode(reference)
}

function siblingsOf(rows: readonly TreeRow[], parentId: string | null) {
  return rows
    .filter((row) => row.parentId === parentId)
    .toSorted((a, b) => (a.orderIndex < b.orderIndex ? -1 : 1))
}

/** `undefined` keeps the node where it is; `null` means the tree root. */
function resolveParent(
  rows: readonly TreeRow[],
  parent: string | null | undefined,
  fallback: string | null,
): string | null {
  if (parent === undefined) return fallback
  if (parent === null) return null
  return findRow(rows, parent).nodeId
}

/** The sibling named by `before` or `after`, if any. */
function pivotOf(
  rows: readonly TreeRow[],
  input: ManageTreeInput,
  movedId: string,
) {
  if (input.before !== undefined && input.after !== undefined) {
    throw new ToolError('Pass only one of `before` and `after`.')
  }
  const reference = input.before ?? input.after
  if (reference === undefined) return null
  const pivot = findRow(rows, reference)
  if (pivot.nodeId === movedId) {
    throw new ToolError('A node cannot be placed next to itself.')
  }
  return pivot
}

/** Nearest strictly-greater/lesser sibling, so shared keys cannot collapse the range. */
function placementIndex(
  rows: readonly TreeRow[],
  parentId: string | null,
  movedId: string,
  pivot: { row: TreeRow; before: boolean } | null,
): string {
  const keys = siblingsOf(rows, parentId)
    .filter((row) => row.nodeId !== movedId)
    .map((row) => row.orderIndex)
  if (!pivot) return nextOrderIndex(keys)
  const { orderIndex } = pivot.row
  if (pivot.before) {
    const lower = keys.findLast((key) => key < orderIndex) ?? null
    return orderIndexBetween(lower, orderIndex)
  }
  return orderIndexAfter(keys, orderIndex)
}

function descendantsOf(rows: readonly TreeRow[], rootId: string): TreeRow[] {
  const collected: TreeRow[] = []
  const frontier = [rootId]
  while (frontier.length > 0) {
    const current = frontier.pop()!
    for (const row of rows) {
      if (row.parentId !== current) continue
      collected.push(row)
      frontier.push(row.nodeId)
    }
  }
  return collected
}

async function runList(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
): Promise<ManageTreeOutput> {
  const rows = projectRows(await TREES[tree].subtree(gql, input.parent ?? null))
  return { tree, nodes: rows }
}

async function runMove(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  loadRows: LoadRows,
): Promise<ManageTreeOutput> {
  const rows = await loadRows()
  const target = findRow(rows, requireField(input, 'node'))
  const pivot = pivotOf(rows, input, target.nodeId)
  const parentId = resolveParent(
    rows,
    input.parent,
    pivot?.parentId ?? target.parentId,
  )
  if (parentId === target.nodeId) {
    throw new ToolError('A node cannot be moved into itself.')
  }
  if (pivot && pivot.parentId !== parentId) {
    throw new ToolError(
      `"${input.before ?? input.after}" is not in the destination folder; name a sibling there or omit \`parent\`.`,
    )
  }

  await TREES[tree].move(gql, {
    nodeId: target.nodeId,
    parentId,
    orderIndex: placementIndex(
      rows,
      parentId,
      target.nodeId,
      pivot && { row: pivot, before: input.before !== undefined },
    ),
  })
  return { tree, action: 'move', nodeId: target.nodeId, parentId }
}

async function runDelete(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  loadRows: LoadRows,
): Promise<ManageTreeOutput> {
  const rows = await loadRows()
  const target = findRow(rows, requireField(input, 'node'))
  const descendants = descendantsOf(rows, target.nodeId)
  const affected = [target, ...descendants]

  if (!input.confirm) {
    return {
      tree,
      action: 'delete',
      confirmed: false,
      nodeId: target.nodeId,
      wouldDelete: affected.length,
      slugPaths: affected.flatMap((row) =>
        row.slugPath == null ? [] : [row.slugPath],
      ),
      hint: 'Nothing was changed. Call again with "confirm": true to delete these.',
    }
  }

  await TREES[tree].remove(gql, { nodeId: target.nodeId })
  return {
    tree,
    action: 'delete',
    confirmed: true,
    nodeId: target.nodeId,
    deleted: affected.length,
  }
}

/** `document_tree_shape_check` rejects a page folder that carries a slug. */
function folderSlug(tree: TreeName, input: ManageTreeInput): string | null {
  if (TREES[tree].folderSlug === 'optional') return input.slug || null
  if (input.slug === undefined) return null
  throw new ToolError(
    `Folders in the ${tree} tree carry no slug and never appear in the URL. Omit \`slug\` and give the folder a \`name\`.`,
  )
}

async function runCreateFolder(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  loadRows: LoadRows,
): Promise<ManageTreeOutput> {
  const rows = await loadRows()
  const parentId = resolveParent(rows, input.parent, null)
  const created = await TREES[tree].addFolder(gql, {
    parentId,
    slug: folderSlug(tree, input),
    name: requireField(input, 'name'),
    orderIndex: nextOrderIndex(
      siblingsOf(rows, parentId).map((row) => row.orderIndex),
    ),
  })
  if (!created) {
    throw new ToolError('The folder was not created; nothing changed.')
  }
  return {
    tree,
    action: 'create_folder',
    nodeId: created.rowId,
    name: created.name,
    parentId,
  }
}

/** A row id needs no lookup; renames would otherwise refetch the tree per node. */
async function resolveNodeId(reference: string, loadRows: LoadRows) {
  if (isUuid(reference)) return reference
  return findRow(await loadRows(), reference).nodeId
}

async function runRename(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  loadRows: LoadRows,
): Promise<ManageTreeOutput> {
  const reference = requireField(input, 'node')
  const name = requireField(input, 'name')
  const nodeId = await resolveNodeId(reference, loadRows)
  if (!(await TREES[tree].rename(gql, { nodeId, name }))) {
    throw noNode(reference)
  }
  return { tree, action: 'rename', nodeId, name }
}

function reslugValue(tree: TreeName, input: ManageTreeInput) {
  if (input.slug !== '') return requireField(input, 'slug')
  if (tree === 'page') return ''
  throw new ToolError(HOMEPAGE_SLUG_RULE)
}

async function runSetIcon(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  loadRows: LoadRows,
): Promise<ManageTreeOutput> {
  const update = TREES[tree].update
  if (!update) throw new ToolError(`Nodes in the ${tree} tree carry no icon.`)
  if (input.icon === undefined) {
    throw new ToolError(
      '`icon` is required for action "set_icon"; pass null to restore the default.',
    )
  }
  const target = findRow(await loadRows(), requireField(input, 'node'))
  await update(gql, { nodeId: target.nodeId, icon: input.icon })
  return { tree, action: 'set_icon', nodeId: target.nodeId, icon: input.icon }
}

async function runDuplicate(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  loadRows: LoadRows,
): Promise<ManageTreeOutput> {
  const duplicate = TREES[tree].duplicate
  if (!duplicate) {
    throw new ToolError(`Nodes in the ${tree} tree cannot be duplicated.`)
  }
  const rows = await loadRows()
  const target = findRow(rows, requireField(input, 'node'))
  if (target.isFolder) {
    throw new ToolError('Only documents can be duplicated, not folders.')
  }
  const copy = await duplicate(gql, {
    nodeId: target.nodeId,
    orderIndex: orderIndexAfter(
      siblingsOf(rows, target.parentId).map((row) => row.orderIndex),
      target.orderIndex,
    ),
  })
  if (!copy?.slug || copy.slugPath == null) {
    throw new ToolError('The copy was not created; nothing changed.')
  }
  return {
    tree,
    action: 'duplicate',
    nodeId: copy.rowId,
    sourceId: target.nodeId,
    slug: copy.slug,
    slugPath: copy.slugPath,
    note: 'The copy carries the draft of the original; it goes live only when published.',
  }
}

async function runReslug(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  loadRows: LoadRows,
): Promise<ManageTreeOutput> {
  const slug = reslugValue(tree, input)
  const rows = await loadRows()
  const target = findRow(rows, requireField(input, 'node'))
  if (target.isFolder && TREES[tree].folderSlug === 'forbidden') {
    throw new ToolError(
      'Page folders carry no slug. Rename its display name instead.',
    )
  }
  if (target.isFolder && slug === '') {
    throw new ToolError('A folder slug cannot be empty.')
  }
  await TREES[tree].reslug(gql, { nodeId: target.nodeId, slug })
  return {
    tree,
    action: 'rename_slug',
    nodeId: target.nodeId,
    slug,
    note: 'The live URL changes only when this is published.',
  }
}

type LoadRows = () => Promise<readonly TreeRow[]>

type RowAction = (
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  loadRows: LoadRows,
) => Promise<ManageTreeOutput>

const ROW_ACTIONS: Record<
  Exclude<ManageTreeInput['action'], 'list'>,
  RowAction
> = {
  move: runMove,
  delete: runDelete,
  create_folder: runCreateFolder,
  set_icon: runSetIcon,
  duplicate: runDuplicate,
  rename_slug: runReslug,
  rename: runRename,
}

function run(gql: GraphQLClient, input: ManageTreeInput) {
  const tree = input.tree
  if (input.action === 'list') return runList(gql, tree, input)

  const loadRows = async () => projectRows(await TREES[tree].subtree(gql, null))
  return ROW_ACTIONS[input.action](gql, tree, input, loadRows)
}

export function registerManageTreeTool(server: ToolServer, gql: GraphQLClient) {
  server.registerTool(
    'manage_tree',
    {
      title: 'Manage tree',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        openWorldHint: false,
      },
    },
    async (input) => jsonResult(await run(gql, input)),
  )
}
