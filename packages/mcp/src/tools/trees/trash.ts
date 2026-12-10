import type { ResultOf } from '@graphql-typed-document-node/core'

import { iteratePages } from '@rblocks/core/internal/content/page.js'
import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'

import { pageOf } from '#tools/paging.js'
import { ToolError } from '#tools/result.js'

import {
  descendantsOf,
  DRY_RUN_SHAPE,
  dryRunOf,
  type NodesOf,
  rowsMatching,
  type TreeName,
  TREES,
  TreeSchema,
} from './descriptors.js'
import { TreeTrashQuery } from './operations.js'

const TrashEntrySchema = z.object({
  nodeId: z.string(),
  name: z.string().nullable(),
  slugPath: z.string().nullable(),
  parentId: z
    .string()
    .nullable()
    .describe('The trashed folder this entry sits in; null at the top.'),
  isFolder: z.boolean(),
  isLive: z
    .boolean()
    .describe(
      'True while the deletion is not published yet; the entry cannot be deleted permanently until then.',
    ),
  deletedAt: z.string().nullable(),
  deletedBy: z.string().nullable(),
})

type TrashEntry = z.infer<typeof TrashEntrySchema>

const PurgeSchema = z.object({
  tree: TreeSchema,
  action: z.enum(['purge', 'empty_trash']),
  nodeId: z.string().nullable().describe('Null for `empty_trash`.'),
  confirmed: z.boolean(),
})

export const TRASH_OUTPUTS = [
  z.object({
    tree: TreeSchema,
    action: z.literal('trash'),
    trashed: z.array(TrashEntrySchema),
  }),
  PurgeSchema.extend(DRY_RUN_SHAPE),
  PurgeSchema.extend({
    deleted: z.number().describe('Trash entries deleted permanently.'),
    itemsDeleted: z
      .number()
      .describe(
        'The pages, symbols, templates or assets among them; folders do not count.',
      ),
    kept: z
      .array(TrashEntrySchema)
      .describe(
        'Entries still in the trash: live ones with the folders above them, and assets whose file is uploading. Try again once the deletion is published or the upload finished.',
      ),
  }),
] as const

type TrashOutput = z.infer<(typeof TRASH_OUTPUTS)[number]>

type TrashRow = NodesOf<ResultOf<typeof TreeTrashQuery>['trash']>

const entryOf = (row: TrashRow, nodeId: string): TrashEntry => ({
  nodeId,
  name: row.lastKnownName ?? null,
  slugPath: row.lastKnownSlugPath ?? null,
  parentId: row.parentNodeId ?? null,
  isFolder: row.nodeType === 'folder',
  isLive: row.isLive ?? false,
  deletedAt: row.deletedAt ?? null,
  deletedBy: row.deletedBy ?? null,
})

/** `unplaced` counts the documents without a node that emptying the page trash deletes too. */
async function loadTrash(gql: GraphQLClient, tree: TreeName) {
  const trees = [TREES[tree].kind]
  const rows = await Array.fromAsync(
    iteratePages(async (after) =>
      pageOf((await gql(TreeTrashQuery, { trees, after })).trash, (row) => row),
    ),
  )
  return {
    entries: rows.flatMap((row) =>
      row.nodeId ? [entryOf(row, row.nodeId)] : [],
    ),
    unplaced: rows.filter((row) => !row.nodeId && !row.isLive).length,
  }
}

/** The live entries with the trashed folders above them, which emptying the trash keeps. */
function heldEntries(entries: readonly TrashEntry[]) {
  const byId = new Map(entries.map((entry) => [entry.nodeId, entry]))
  const held = new Set<TrashEntry>()
  for (const live of entries.filter((entry) => entry.isLive)) {
    let current: TrashEntry | undefined = live
    while (current && !held.has(current)) {
      held.add(current)
      current = byId.get(current.parentId ?? '')
    }
  }
  return held
}

const labelOf = (entry: TrashEntry) => entry.slugPath ?? entry.nodeId

type Trash = Awaited<ReturnType<typeof loadTrash>>

/** What a confirmed call would delete of `listed`, with `unplaced` documents on top. */
function purgeDryRun(listed: readonly TrashEntry[], unplaced: number) {
  const held = heldEntries(listed)
  const dryRun = dryRunOf(
    listed.filter((entry) => !held.has(entry)),
    [
      'Nothing was changed. Call again with "confirm": true to delete these permanently; they cannot be restored afterwards and content that uses them loses them.',
      ...(held.size > 0
        ? [
            `${held.size} entries stay in the trash: they are live until the deletion is published, or hold one that is.`,
          ]
        : []),
    ].join(' '),
  )
  return { ...dryRun, wouldDelete: dryRun.wouldDelete + unplaced }
}

/** What emptying the trash left of `before` and how many of its entries went. */
async function emptied(gql: GraphQLClient, tree: TreeName, before: Trash) {
  const after = await loadTrash(gql, tree)
  const left = new Set(after.entries.map((entry) => entry.nodeId))
  const kept = before.entries.filter((entry) => left.has(entry.nodeId))
  return {
    kept,
    deleted:
      before.entries.length -
      kept.length +
      Math.max(0, before.unplaced - after.unplaced),
  }
}

function findEntry(entries: readonly TrashEntry[], reference: string) {
  const matches = rowsMatching(entries, reference)
  if (matches.length === 1) return matches[0]!
  throw new ToolError(
    matches.length === 0
      ? `No "${reference}" in the trash of this tree. Call this tool with "action": "trash" to see it.`
      : `Several trash entries had the path "${reference}"; pass the node id of one.`,
  )
}

export async function listTrash(
  gql: GraphQLClient,
  tree: TreeName,
): Promise<TrashOutput> {
  const { entries } = await loadTrash(gql, tree)
  return { tree, action: 'trash', trashed: entries }
}

/** Deletes a trash entry with everything trashed below it, or the whole trash for a null reference; only reports until confirmed. */
export async function purgeTrash(
  gql: GraphQLClient,
  tree: TreeName,
  reference: string | null,
  confirm = false,
): Promise<TrashOutput> {
  const trash = await loadTrash(gql, tree)
  const target = reference === null ? null : findEntry(trash.entries, reference)
  const listed = target
    ? [target, ...descendantsOf(trash.entries, target.nodeId)]
    : trash.entries
  const live = listed.filter((entry) => entry.isLive)
  if (target && live.length > 0) {
    throw new ToolError(
      `Still live until the deletion is published: ${live
        .map((entry) => labelOf(entry))
        .join(
          ', ',
        )}. Nothing was deleted; try again once someone submitted the draft publish.`,
    )
  }
  const acted = {
    tree,
    action: target ? ('purge' as const) : ('empty_trash' as const),
    nodeId: target?.nodeId ?? null,
  }

  if (!confirm) {
    return { ...acted, ...purgeDryRun(listed, target ? 0 : trash.unplaced) }
  }

  const itemsDeleted = await TREES[tree].purge(gql, acted.nodeId)
  const outcome = target
    ? { kept: [], deleted: listed.length }
    : await emptied(gql, tree, trash)
  return { ...acted, confirmed: true, itemsDeleted, ...outcome }
}
