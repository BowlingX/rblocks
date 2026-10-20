import type { CollectionSortKey, CollectionWhere } from '@rblocks/core/content'
import type { CollectionSchema } from '@rblocks/core/schema'

import { orderIndexBetween } from '@rblocks/core/cms/tree-order'
import { isItemReference, itemReference } from '@rblocks/core/fields'
import * as z from 'zod'

import type { McpCollectionItemStateFragment } from '#gql/graphql.js'
import type { CollectionDescriptor } from '#registry/collections.js'
import type { ToolServer } from '#tools/guard.js'

import { problemSummary } from '#tools/edit-core.js'
import { jsonResult, ToolError } from '#tools/result.js'

import type { CollectionToolsContext } from './context.js'
import type { CollectionTarget } from './field-writes.js'

import { collectionClient } from './context.js'
import { collectionCall } from './failures.js'
import { readItemState } from './item-state.js'
import { MoveCollectionItemMutation } from './operations.js'
import { collectionNameInput } from './schemas.js'
import { ID_INPUT, notATree, targetOf, writeNote } from './writes.js'

const DESCRIPTION = [
  'Move an item of a sortable collection or a tree: `before` or `after` a',
  'sibling, or to the `first` or `last` place, and in a tree below another',
  '`parent`. A sibling in another branch of the tree also moves the item to',
  'that branch. Items of a sortable collection that change parent go last',
  'unless placed. Trees that are not sortable take only `parent`.',
].join(' ')

function moveInput(name: z.ZodType<string>) {
  return z.object({
    collection: name,
    id: ID_INPUT,
    before: ID_INPUT.optional().describe('Place it just before this item.'),
    after: ID_INPUT.optional().describe('Place it just after this item.'),
    position: z.enum(['first', 'last']).optional(),
    parent: z
      .string()
      .nullable()
      .optional()
      .describe('Trees only: the new parent item, or null for the top level.'),
  })
}

type MoveInput = z.infer<ReturnType<typeof moveInput>>

const OutputSchema = z.object({
  id: z.string(),
  parent: z.string().nullable().optional(),
  orderIndex: z.string().optional(),
  note: z.string(),
})

const parentOf = (state: McpCollectionItemStateFragment, field: string) => {
  const value = (state.draftData as Record<string, unknown> | null)?.[field]
  return isItemReference(value) ? value.id : null
}

type Rule = (
  input: MoveInput,
  descriptor: CollectionDescriptor,
) => string | false

const placements = (input: MoveInput) =>
  [input.before, input.after, input.position].filter(
    (entry) => entry !== undefined,
  ).length

/** The tool takes only sortable collections and trees, so one that is not sortable is a tree. */
const RULES: readonly Rule[] = [
  (input) =>
    placements(input) > 1 && 'Pass one of `before`, `after` or `position`.',
  (input, { name, sortable }) =>
    !sortable &&
    placements(input) > 0 &&
    `Collection "${name}" is not sortable; pass only \`parent\`.`,
  (input, descriptor) =>
    descriptor.parentField === undefined &&
    input.parent !== undefined &&
    notATree(descriptor),
  (input) =>
    placements(input) === 0 &&
    input.parent === undefined &&
    'Pass `before`, `after`, `position` or `parent`.',
  (input) =>
    (input.before === input.id || input.after === input.id) &&
    'An item cannot be placed next to itself.',
]

function refuseBadPlacement(
  { descriptor }: CollectionTarget,
  input: MoveInput,
) {
  const problems = RULES.flatMap((rule) => rule(input, descriptor) || [])
  if (problems.length > 0) throw new ToolError(problemSummary(problems))
}

interface Move {
  target: CollectionTarget
  input: MoveInput
  state: McpCollectionItemStateFragment
  anchor: McpCollectionItemStateFragment | null
}

async function readMove(
  ctx: CollectionToolsContext,
  target: CollectionTarget,
  input: MoveInput,
) {
  const anchorId = input.before ?? input.after
  const [state, anchor] = await Promise.all([
    readItemState(ctx.gql, input.collection, input.id),
    anchorId === undefined
      ? null
      : readItemState(ctx.gql, input.collection, anchorId),
  ])
  const trashed = [state, anchor].find((entry) => entry?.deletedAt)
  if (trashed) {
    throw new ToolError(
      `Item ${trashed.rowId} is in the trash; restore_collection_item brings it back first.`,
    )
  }
  return { target, input, state, anchor }
}

/** A sibling decides the branch; without one, `parent` does, else the item stays where it is. */
function parentsOf({ target, input, state, anchor }: Move) {
  const field = target.descriptor.parentField
  if (field === undefined) return null
  const current = parentOf(state, field)
  const asked = input.parent === undefined ? current : input.parent
  const next = anchor ? parentOf(anchor, field) : asked
  if (anchor && input.parent !== undefined && input.parent !== next) {
    throw new ToolError(
      `Item ${anchor.rowId} sits below ${next ?? 'the top level'}, not below \`parent\`; leave out one of them.`,
    )
  }
  return { next, changed: next !== current }
}

type Parents = ReturnType<typeof parentsOf>

async function reparent(
  ctx: CollectionToolsContext,
  { descriptor }: CollectionTarget,
  id: string,
  parent: string | null,
) {
  const { client } = collectionClient(ctx, descriptor.name)
  await collectionCall(() =>
    client.patch(id, {
      [descriptor.parentField!]:
        parent && itemReference(descriptor.name, parent),
    }),
  )
}

/** `after` and `first` read the siblings upwards from the anchor; the others downwards, so an unplaced move goes last. */
async function siblingKey(
  ctx: CollectionToolsContext,
  { target, input, anchor }: Move,
  parent: string | null,
) {
  const field = target.descriptor.parentField
  const ascending = input.after !== undefined || input.position === 'first'
  const { client } = collectionClient(ctx, target.descriptor.name)
  const page = await collectionCall(() =>
    client.find({
      ...(field && {
        where: { [field]: parent } as CollectionWhere<CollectionSchema>,
      }),
      orderBy: '$order' as CollectionSortKey<CollectionSchema>,
      direction: ascending ? 'asc' : 'desc',
      after: anchor?.rowId ?? null,
      fields: [],
      first: 2,
    }),
  )
  const anchorKey = anchor?.orderIndex ?? null
  const neighbour =
    page.items.find((item) => item.id !== input.id)?.orderIndex ?? null
  return ascending
    ? orderIndexBetween(anchorKey, neighbour)
    : orderIndexBetween(neighbour, anchorKey)
}

/** A sortable item takes a new key when placed or when it changes parent. */
async function newOrderIndex(
  ctx: CollectionToolsContext,
  move: Move,
  parents: Parents,
) {
  const placed =
    move.anchor !== null ||
    move.input.position !== undefined ||
    parents?.changed === true
  if (!move.target.descriptor.sortable || !placed) return
  return await siblingKey(ctx, move, parents?.next ?? null)
}

/** The server places a key a sibling holds right after that sibling, so it reports the key it stored. */
async function placeItem(
  ctx: CollectionToolsContext,
  id: string,
  orderIndex: string,
) {
  const data = await collectionCall(() =>
    ctx.gql(MoveCollectionItemMutation, { id, orderIndex }),
  )
  return data.moveCollectionItem?.result?.orderIndex
}

async function moveItem(ctx: CollectionToolsContext, input: MoveInput) {
  const target = targetOf(ctx, input.collection)
  refuseBadPlacement(target, input)
  const move = await readMove(ctx, target, input)
  const parents = parentsOf(move)
  const [, orderIndex] = await Promise.all([
    parents?.changed && reparent(ctx, target, input.id, parents.next),
    newOrderIndex(ctx, move, parents),
  ])
  const stored = orderIndex && (await placeItem(ctx, input.id, orderIndex))
  return jsonResult({
    id: input.id,
    ...(parents && { parent: parents.next }),
    ...(stored && { orderIndex: stored }),
    note: writeNote(target.descriptor),
  })
}

export function registerMoveCollectionItemTool(
  server: ToolServer,
  ctx: CollectionToolsContext,
) {
  const name = collectionNameInput(
    ctx.collections.filter(
      (descriptor) =>
        descriptor.sortable || descriptor.parentField !== undefined,
    ),
  )
  if (!name) return
  server.registerTool(
    'move_collection_item',
    {
      title: 'Move a collection item',
      description: DESCRIPTION,
      inputSchema: moveInput(name),
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    (input) => moveItem(ctx, input),
  )
}
