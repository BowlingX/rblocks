import { iteratePages } from '@rblocks/core/internal/content/page.js'
import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'

import { pageOf } from '#tools/paging.js'
import { ToolError } from '#tools/result.js'

import {
  type TreeName,
  descendantsOf,
  DRY_RUN_SHAPE,
  dryRunOf,
  rowsMatching,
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
    assetsDeleted: z.number(),
    kept: z
      .array(TrashEntrySchema)
      .describe(
        'Entries still in the trash because a file for them is uploading; try again once it finished.',
      ),
  }),
] as const

type TrashOutput = z.infer<(typeof TRASH_OUTPUTS)[number]>

async function loadTrash(gql: GraphQLClient, tree: TreeName) {
  const trees = [TREES[tree].kind]
  const pages = iteratePages(async (after) =>
    pageOf((await gql(TreeTrashQuery, { trees, after })).trash, (row) => row),
  )
  const entries: TrashEntry[] = []
  for await (const row of pages) {
    if (!row.nodeId) continue
    entries.push({
      nodeId: row.nodeId,
      name: row.lastKnownName ?? null,
      slugPath: row.lastKnownSlugPath ?? null,
      parentId: row.parentNodeId ?? null,
      isFolder: row.nodeType === 'folder',
      deletedAt: row.deletedAt ?? null,
      deletedBy: row.deletedBy ?? null,
    })
  }
  return entries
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
  return { tree, action: 'trash', trashed: await loadTrash(gql, tree) }
}

/** Deletes a trash entry with everything trashed below it, or the whole trash for a null reference; only reports until confirmed. */
export async function purgeTrash(
  gql: GraphQLClient,
  tree: TreeName,
  reference: string | null,
  confirm = false,
): Promise<TrashOutput> {
  const purge = TREES[tree].purge
  if (!purge) {
    throw new ToolError(
      `The ${tree} trash cannot be deleted permanently yet; only the asset tree supports it.`,
    )
  }
  const entries = await loadTrash(gql, tree)
  const target = reference === null ? null : findEntry(entries, reference)
  const affected = target
    ? [target, ...descendantsOf(entries, target.nodeId)]
    : entries
  const acted = {
    tree,
    action: target ? ('purge' as const) : ('empty_trash' as const),
    nodeId: target?.nodeId ?? null,
  }

  if (!confirm) {
    return {
      ...acted,
      ...dryRunOf(
        affected,
        'Nothing was changed. Call again with "confirm": true to delete these permanently; they cannot be restored afterwards and content that uses them loses them.',
      ),
    }
  }

  const assetsDeleted = await purge(gql, acted.nodeId)
  const left = new Set(
    (await loadTrash(gql, tree)).map((entry) => entry.nodeId),
  )
  const kept = affected.filter((entry) => left.has(entry.nodeId))
  return {
    ...acted,
    confirmed: true,
    deleted: affected.length - kept.length,
    assetsDeleted,
    kept,
  }
}
