import type * as z from 'zod'

import { memoize } from 'es-toolkit'

import type {
  CollectionRegistry,
  CollectionSchema,
} from '#schema/collection.js'

import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'

import type { ExpandNode, ExpandRead, ReferrerRead } from './expand.js'
import type { CollectionItem, CollectionItemTree } from './types.js'

import {
  pageItems,
  type PagingArgs,
  pagingVariables,
  warnInvalid,
  whereVariable,
} from '../paging.js'
import { pickSchema } from '../pick-schema.js'
import { treeOfPath } from '../tree.js'
import { expandPlan, mergeFields } from './expand.js'
import { mapReferencesAt, referencesAt } from './field-keys.js'
import {
  ContentCollectionItemDraftFragment,
  ContentCollectionItemFragment,
  ContentCollectionItemReadFragment,
  ContentCollectionPageItemFragment,
  ContentCollectionReferrerFragment,
} from './operations.js'

export interface CollectionClientOptions {
  /** Reads drafts; the source's token needs `content:read`. */
  drafts?: boolean
  /** Called for a stored item that no longer fits the schema, which is skipped; defaults to a console warning. */
  onInvalidItem?: (id: string, error: z.ZodError) => void
  /** Resolves collections that reads give by name. */
  collections?: CollectionRegistry
}

type ReadRow = FragmentType<typeof ContentCollectionItemReadFragment>

export type PageRow = FragmentType<typeof ContentCollectionPageItemFragment>

export type DraftRow = FragmentType<typeof ContentCollectionItemDraftFragment>

export type WriteResult = { item?: { result?: DraftRow | null } | null }

type ReferrerRow = FragmentType<typeof ContentCollectionReferrerFragment>

type StoredRow = FragmentType<typeof ContentCollectionItemFragment> & {
  liveData?: unknown
  draftData?: unknown
  orderKey?: string | null
  treePath?: readonly (string | null)[] | null
  slugPath?: string | null
  ancestorsList?: readonly (StoredRow | null)[] | null
  referencedItemsList?:
    | readonly (
        | (ReadRow & { ancestorsList?: readonly (ReadRow | null)[] | null })
        | null
      )[]
    | null
  referencedBy?: readonly { referrers: readonly ReferrerRow[] }[] | null
}

function treeOf(row: StoredRow): CollectionItemTree | null {
  const path = treeOfPath(row.treePath)
  return path && { ...path, slugPath: row.slugPath ?? null }
}

type ReadItem = CollectionItem<CollectionSchema> & {
  ancestors?: CollectionItem<CollectionSchema>[]
  referencedBy?: Record<string, CollectionItem<CollectionSchema>[]>
}

const readRow = (row: ReadRow): StoredRow =>
  unmask(ContentCollectionItemReadFragment, row)

export interface PageArgs extends Omit<PagingArgs, 'where'> {
  fields?: readonly string[] | null
  expand?: readonly ExpandRead[]
  referrers?: readonly (readonly [string, ReferrerRead])[]
}

export function filterVariables(args: { where?: object; search?: string }) {
  return { filter: whereVariable(args.where), search: args.search || null }
}

export function pageVariables(
  args: Omit<PageArgs, 'expand'> & { where?: object },
) {
  return { ...pagingVariables(args), search: args.search || null }
}

const rowIdOf = (row: StoredRow) =>
  unmask(ContentCollectionItemFragment, row).rowId

const withReferrers = (
  item: ReadItem,
  referencedBy: ReadItem['referencedBy'] | null,
): ReadItem => (referencedBy ? { ...item, referencedBy } : item)

const dataOf = ({ drafts }: CollectionClientOptions, row: StoredRow) =>
  drafts ? row.draftData : row.liveData

function toItem(
  opts: CollectionClientOptions,
  row: StoredRow,
  data: unknown,
  of: CollectionSchema,
  schema: z.ZodType = of.fields,
): ReadItem | null {
  const fields = unmask(ContentCollectionItemFragment, row)
  const parsed = schema.safeParse(data)
  if (!parsed.success) {
    const report = opts.onInvalidItem ?? warnInvalid(`collection "${of.name}"`)
    report(fields.rowId, parsed.error)
    return null
  }
  const item: CollectionItem<CollectionSchema> = {
    id: fields.rowId,
    data: parsed.data as CollectionItem<CollectionSchema>['data'],
    revision: fields.revision,
    status: fields.status ?? 'draft',
    orderIndex: row.orderKey ?? null,
    createdAt: fields.createdAt,
    updatedAt: fields.updatedAt,
    publishedAt: fields.publishedAt ?? null,
    tree: treeOf(row),
  }
  return row.ancestorsList
    ? { ...item, ancestors: ancestorItems(opts, row.ancestorsList, of, schema) }
    : item
}

function ancestorItems(
  opts: CollectionClientOptions,
  rows: readonly (StoredRow | null)[],
  of: CollectionSchema,
  schema: z.ZodType,
) {
  return rows.flatMap(
    (ancestor) =>
      (ancestor &&
        toItem(opts, ancestor, dataOf(opts, ancestor), of, schema)) ??
      [],
  )
}

interface Reached {
  target: CollectionSchema
  fields: Set<string> | null
}

function* reachedBy(
  opts: CollectionClientOptions,
  nodes: readonly ExpandNode[],
  holder: unknown,
  rows: ReadonlyMap<string, StoredRow>,
): Generator<[string, ExpandNode]> {
  for (const node of nodes) {
    for (const { id, collection } of referencesAt(holder, node.segments)) {
      const row = rows.get(id)
      if (row && collection === node.target.name) {
        yield [id, node]
        yield* reachedBy(opts, node.children, dataOf(opts, row), rows)
      }
    }
  }
}

function reachedItems(
  opts: CollectionClientOptions,
  plan: readonly ExpandNode[],
  data: unknown,
  rows: ReadonlyMap<string, StoredRow>,
) {
  const reached = new Map<string, Reached>()
  for (const [id, node] of reachedBy(opts, plan, data, rows)) {
    reached.set(id, {
      target: node.target,
      fields: mergeFields(reached.get(id)?.fields, node.fields),
    })
  }
  return reached
}

function referencedItems(
  opts: CollectionClientOptions,
  plan: readonly ExpandNode[],
  row: StoredRow,
) {
  const rows = new Map(
    (row.referencedItemsList ?? []).flatMap(
      (referenced): [string, StoredRow][] => {
        if (!referenced) return []
        const read = {
          ...readRow(referenced),
          ancestorsList: referenced.ancestorsList?.map(
            (ancestor) => ancestor && readRow(ancestor),
          ),
        }
        return [[unmask(ContentCollectionItemFragment, read).rowId, read]]
      },
    ),
  )
  const reached = reachedItems(opts, plan, dataOf(opts, row), rows)
  const itemOf = memoize((id: string) => {
    const read = rows.get(id)
    const at = reached.get(id)
    return read && at
      ? toItem(
          opts,
          read,
          dataOf(opts, read),
          at.target,
          pickSchema(at.target.fields, at.fields ? [...at.fields] : undefined),
        )
      : null
  })
  const attach = <T extends { data: object }>(
    item: T,
    nodes: readonly ExpandNode[],
  ): T => ({
    ...item,
    data: nodes.reduce<unknown>(
      (data, node) =>
        mapReferencesAt(data, node.segments, (reference) => {
          const found =
            reference.collection === node.target.name
              ? itemOf(reference.id)
              : null
          return { ...reference, item: found && attach(found, node.children) }
        }),
      item.data,
    ) as object,
  })
  return attach
}

function referrersOf(
  opts: CollectionClientOptions,
  referrers: readonly (readonly [string, ReferrerRead])[],
) {
  const reads = referrers.map(([alias, entry]) => ({
    alias,
    collection: entry.collection,
    schema: pickSchema(entry.collection.fields, entry.fields),
  }))
  return ({ referencedBy }: StoredRow) =>
    referencedBy &&
    Object.fromEntries(
      reads.map(({ alias, collection, schema }, index) => [
        alias,
        (referencedBy[index]?.referrers ?? []).flatMap((referrer) => {
          const { item, data } = unmask(
            ContentCollectionReferrerFragment,
            referrer,
          )
          return toItem(opts, item, data, collection, schema) ?? []
        }),
      ]),
    )
}

const pageParser =
  (opts: CollectionClientOptions) =>
  (
    collection: CollectionSchema,
    listed: readonly (PageRow | null)[] | null | undefined,
    args: PageArgs,
  ) => {
    const rows = (listed ?? []).flatMap((row): StoredRow[] =>
      row ? [unmask(ContentCollectionPageItemFragment, row)] : [],
    )
    const plan = expandPlan(collection, args.expand ?? [])
    const schema = pickSchema(collection.fields, args.fields ?? undefined)
    const referencedBy = referrersOf(opts, args.referrers ?? [])
    return pageItems(
      rows,
      args,
      (row) => {
        const item = toItem(opts, row, dataOf(opts, row), collection, schema)
        return (
          item &&
          withReferrers(
            referencedItems(opts, plan, row)(item, plan),
            referencedBy(row),
          )
        )
      },
      rowIdOf,
    )
  }

export type PageReader = ReturnType<typeof createPageReader>

/** A write was saved, but the item it stored no longer fits the collection schema; `issues` says why. */
export class WrittenItemUnfitError extends Error {
  readonly collection: string
  readonly itemId: string
  readonly issues: z.ZodError

  constructor(collection: string, itemId: string, issues: z.ZodError) {
    super(
      `Collection "${collection}": item ${itemId} was saved but no longer fits the schema.`,
    )
    this.name = 'WrittenItemUnfitError'
    this.collection = collection
    this.itemId = itemId
    this.issues = issues
  }
}

export function createPageReader(options: CollectionClientOptions) {
  return {
    published: !options.drafts,
    writtenItem: <C extends CollectionSchema>(data: WriteResult, of: C) => {
      const row = data.item?.result
      if (!row) {
        throw new Error(`Collection "${of.name}": the write returned no item.`)
      }
      const read = unmask(ContentCollectionItemDraftFragment, row)
      const unfit = (id: string, issues: z.ZodError) => {
        throw new WrittenItemUnfitError(of.name, id, issues)
      }
      const item = toItem(
        { ...options, onInvalidItem: unfit },
        read,
        read.draftData,
        of,
      )
      return item as CollectionItem<C>
    },
    parsePage: pageParser(options),
  }
}
