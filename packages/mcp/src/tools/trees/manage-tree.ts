import { nextOrderIndex, orderIndexBetween } from '@rblocks/core/cms/tree-order'
import { z } from 'zod'

import type { GraphQLClient } from '../../graphql/client.js'
import type { ToolServer } from '../guard.js'
import type { TreeName, TreeRow } from './descriptors.js'

import { ASSET_WRITE_SCOPE, CONTENT_WRITE_SCOPE } from '../../scopes.js'
import { jsonResult } from '../result.js'
import { SLUG_DESCRIPTION, SLUG_PATTERN } from '../slug.js'
import { STAMP_NOTE } from '../stamps.js'
import { ToolError } from '../tool-error.js'
import { projectRows, TREE_KINDS, TREES, TreeRowSchema } from './descriptors.js'

const DESCRIPTION = [
  'Read and restructure the four content trees: pages, symbols, templates and',
  'the asset library. `list` reports a tree and is the only way to discover',
  'folder ids; the rest move, rename, re-slug, delete and create folders.',
  'Address a node by its row id or by its slug path. `move` takes a `parent`',
  '(omit to keep the current one, pass null for the root) and optionally',
  '`before` or `after` a sibling; omitting both appends.',
  'Renaming a slug changes the URL a page is published under, but only once',
  'someone publishes; the live site keeps the old one until then.',
  'Folders in the page tree are URL-transparent: they take a `name` but no',
  '`slug`, and a page inside one keeps its single-segment path. Folders in the',
  'symbol, template and asset trees do take a slug, and it is part of the path.',
  '`delete` removes the node and everything nested under it. Called without',
  '`confirm`, it changes nothing and reports what would go; call it again with',
  '`"confirm": true` to carry it out.',
  'Structural changes queue a publish operation, exactly as the editor does.',
  STAMP_NOTE,
].join(' ')

const InputSchema = z.object({
  tree: z.enum(TREE_KINDS).describe('Which tree to act on.'),
  action: z
    .enum(['list', 'move', 'rename', 'rename_slug', 'delete', 'create_folder'])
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
      'Destination folder for `move` and `create_folder`, and the subtree to report for `list`. Null means the tree root; omit on `move` to keep the current parent.',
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
  slug: z
    .string()
    .regex(SLUG_PATTERN)
    .optional()
    .describe(
      `For \`rename_slug\`, and for \`create_folder\` everywhere except the page tree. ${SLUG_DESCRIPTION}`,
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

function findRow(rows: readonly TreeRow[], reference: string): TreeRow {
  const match = rows.find(
    (row) => row.nodeId === reference || row.slugPath === reference,
  )
  if (match) return match
  throw new ToolError(
    `No node "${reference}" in this tree. Call this tool with "action": "list" to see it.`,
  )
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

/** Nearest strictly-greater/lesser sibling, so shared keys cannot collapse the range. */
function placementIndex(
  rows: readonly TreeRow[],
  parentId: string | null,
  input: ManageTreeInput,
  movedId: string,
): string {
  const siblings = siblingsOf(rows, parentId).filter(
    (row) => row.nodeId !== movedId,
  )
  const pivotRef = input.before ?? input.after
  if (!pivotRef) return nextOrderIndex(siblings.map((row) => row.orderIndex))

  const pivot = findRow(rows, pivotRef)
  const keys = siblings.map((row) => row.orderIndex)
  if (input.before) {
    const lower = keys.findLast((key) => key < pivot.orderIndex) ?? null
    return orderIndexBetween(lower, pivot.orderIndex)
  }
  const upper = keys.find((key) => key > pivot.orderIndex) ?? null
  return orderIndexBetween(pivot.orderIndex, upper)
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
  rows: readonly TreeRow[],
): Promise<ManageTreeOutput> {
  const target = findRow(rows, requireField(input, 'node'))
  const parentId = resolveParent(rows, input.parent, target.parentId)
  if (parentId === target.nodeId) {
    throw new ToolError('A node cannot be moved into itself.')
  }

  await TREES[tree].move(gql, {
    nodeId: target.nodeId,
    parentId,
    orderIndex: placementIndex(rows, parentId, input, target.nodeId),
  })
  return { tree, action: 'move', nodeId: target.nodeId, parentId }
}

async function runDelete(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  rows: readonly TreeRow[],
): Promise<ManageTreeOutput> {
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
        row.slugPath ? [row.slugPath] : [],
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
  if (TREES[tree].folderSlug === 'required') return requireField(input, 'slug')
  if (input.slug === undefined) return null
  throw new ToolError(
    `Folders in the ${tree} tree carry no slug and never appear in the URL. Omit \`slug\` and give the folder a \`name\`.`,
  )
}

async function runCreateFolder(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  rows: readonly TreeRow[],
): Promise<ManageTreeOutput> {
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

/** The backend rejects it anyway; naming the scope makes the refusal actionable. */
function assertScope(deps: ManageTreeDeps, input: ManageTreeInput) {
  if (input.action === 'list') return
  const required =
    TREES[input.tree].scope === 'asset'
      ? ASSET_WRITE_SCOPE
      : CONTENT_WRITE_SCOPE
  if (deps.scopes.includes(required)) return
  throw new ToolError(
    `Changing the ${input.tree} tree needs the ${required} scope, which this token does not carry.`,
  )
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu

/** A row id needs no lookup; renames would otherwise refetch the tree per node. */
async function resolveNodeId(
  gql: GraphQLClient,
  tree: TreeName,
  reference: string,
) {
  if (UUID.test(reference)) return reference
  const rows = projectRows(await TREES[tree].subtree(gql, null))
  return findRow(rows, reference).nodeId
}

async function runRename(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
): Promise<ManageTreeOutput> {
  const nodeId = await resolveNodeId(gql, tree, requireField(input, 'node'))
  const name = requireField(input, 'name')
  await TREES[tree].rename(gql, { nodeId, name })
  return { tree, action: 'rename', nodeId, name }
}

async function runReslug(
  gql: GraphQLClient,
  tree: TreeName,
  input: ManageTreeInput,
  rows: readonly TreeRow[],
): Promise<ManageTreeOutput> {
  const target = findRow(rows, requireField(input, 'node'))
  if (target.isFolder) {
    throw new ToolError(
      'Folders carry no slug. Rename its display name instead.',
    )
  }
  const slug = requireField(input, 'slug')
  await TREES[tree].reslug(gql, { nodeId: target.nodeId, slug })
  return {
    tree,
    action: 'rename_slug',
    nodeId: target.nodeId,
    slug,
    note: 'The live URL changes only when this is published.',
  }
}

async function run(deps: ManageTreeDeps, input: ManageTreeInput) {
  const gql = deps.gql
  const tree = input.tree
  assertScope(deps, input)
  if (input.action === 'list') return runList(gql, tree, input)
  if (input.action === 'rename') return runRename(gql, tree, input)

  const rows = projectRows(await TREES[tree].subtree(gql, null))
  switch (input.action) {
    case 'move':
      return runMove(gql, tree, input, rows)
    case 'delete':
      return runDelete(gql, tree, input, rows)
    case 'create_folder':
      return runCreateFolder(gql, tree, input, rows)
    default:
      return runReslug(gql, tree, input, rows)
  }
}

export interface ManageTreeDeps {
  gql: GraphQLClient
  /** Scopes the caller's token carries, for the per-tree write gate. */
  scopes: readonly string[]
}

export function registerManageTreeTool(
  server: ToolServer,
  deps: ManageTreeDeps,
) {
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
    async (input) => jsonResult(await run(deps, input)),
  )
}
