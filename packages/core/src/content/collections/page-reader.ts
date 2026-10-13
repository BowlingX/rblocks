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

import { expandPlan, mergeFields } from './expand.js'
import { mapReferencesAt, referencesAt } from './field-keys.js'
import {
  ContentCollectionItemDraftFragment,
  ContentCollectionItemFragment,
  ContentCollectionItemReadFragment,
  ContentCollectionPageItemFragment,
  ContentCollectionReferrerFragment,
} from './operations.js'
import { orderVariables } from './order-variables.js'
import { COLLECTION_PAGE_MAX } from './page-max.js'
import { pickFieldsSchema } from './pick-fields.js'
import { treeOfPath } from './tree.js'

export interface CollectionClientOptions {
  /** Reads drafts; the source's token needs `content:read`. */
  drafts?: boolean
  /** Called for a stored item that no longer fits the schema, which is skipped; defaults to a console warning. */
  onInvalidItem?: (id: string, error: z.ZodError) => void
  /** Resolves collections that reads give by name. */
  collections?: CollectionRegistry
}

type ReadRow = FragmentType<typeof ContentCollectionItemReadFragment>

type AncestorRows = readonly (ReadRow | null)[] | null

export type PageRow = FragmentType<typeof ContentCollectionPageItemFragment>

export type DraftRow = FragmentType<typeof ContentCollectionItemDraftFragment>

type ReferrerRow = FragmentType<typeof ContentCollectionReferrerFragment>

type StoredRow = FragmentType<typeof ContentCollectionItemFragment> & {
  liveData?: unknown
  draftData?: unknown
  treePath?: readonly (string | null)[] | null
  slugPath?: string | null
  ancestorsList?: AncestorRows
  referencedItemsList?:
    | readonly ((ReadRow & { ancestorsList?: AncestorRows }) | null)[]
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

export interface PageArgs {
  fields?: readonly string[] | null
  expand?: readonly ExpandRead[]
  orderBy?: string | null
  direction?: 'asc' | 'desc'
  search?: string
  first?: number
  after?: string | null
  offset?: number
  referrers?: readonly (readonly [string, ReferrerRead])[]
}

const warnInvalid = (collection: string) => (id: string, error: z.ZodError) => {
  console.warn(
    `[rblocks] collection "${collection}": item ${id} no longer fits the schema and is skipped.`,
    error.issues,
  )
}

function pageWindow({ first = 50, search, orderBy }: PageArgs) {
  const size = Math.min(Math.max(first, 1), COLLECTION_PAGE_MAX)
  const paged = !(search && !orderBy)
  return {
    first: size,
    paged,
    read: paged ? Math.min(size + 1, COLLECTION_PAGE_MAX) : size,
  }
}

export function filterVariables(args: { where?: object; search?: string }) {
  return {
    filter:
      args.where && Object.keys(args.where).length > 0 ? args.where : null,
    search: args.search || null,
  }
}

export function pageVariables(
  args: Omit<PageArgs, 'expand'> & { where?: object },
) {
  return {
    ...filterVariables(args),
    ...orderVariables(args),
    after: args.after ?? null,
    offset: args.offset ?? null,
    first: pageWindow(args).read,
  }
}

function cursorAfter(rows: readonly StoredRow[], first: number) {
  const last = rows[Math.min(rows.length, first) - 1]
  const more = rows.length > first || rows.length === COLLECTION_PAGE_MAX
  return more && last ? unmask(ContentCollectionItemFragment, last).rowId : null
}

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
    const report = opts.onInvalidItem ?? warnInvalid(of.name)
    report(fields.rowId, parsed.error)
    return null
  }
  const item: CollectionItem<CollectionSchema> = {
    id: fields.rowId,
    data: parsed.data as CollectionItem<CollectionSchema>['data'],
    revision: fields.revision,
    status: fields.status ?? 'draft',
    orderIndex: fields.orderIndex ?? null,
    createdAt: fields.createdAt,
    updatedAt: fields.updatedAt,
    publishedAt: fields.publishedAt ?? null,
    tree: treeOf(row),
  }
  return row.ancestorsList
    ? { ...item, ancestors: ancestorItems(opts, row.ancestorsList, of) }
    : item
}

function ancestorItems(
  opts: CollectionClientOptions,
  rows: NonNullable<AncestorRows>,
  of: CollectionSchema,
) {
  return rows.flatMap((ancestor) => {
    const read = ancestor && readRow(ancestor)
    return (read && toItem(opts, read, dataOf(opts, read), of)) ?? []
  })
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

/** Attaches the items a row's references point at along `plan`, each read with the fields of every hop that reached it. */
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
          ancestorsList: referenced.ancestorsList,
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
          pickFieldsSchema(at.target, at.fields ? [...at.fields] : undefined),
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
    schema: pickFieldsSchema(entry.collection, entry.fields),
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
    const { first, paged } = pageWindow(args)
    const plan = expandPlan(collection, args.expand ?? [])
    const schema = pickFieldsSchema(collection, args.fields ?? undefined)
    const referencedBy = referrersOf(opts, args.referrers ?? [])
    const items = rows.slice(0, first).flatMap((row) => {
      const item = toItem(opts, row, dataOf(opts, row), collection, schema)
      return item
        ? [
            withReferrers(
              referencedItems(opts, plan, row)(item, plan),
              referencedBy(row),
            ),
          ]
        : []
    })
    return { items, nextCursor: paged ? cursorAfter(rows, first) : null }
  }

export function createPageReader(options: CollectionClientOptions) {
  return {
    published: !options.drafts,
    writtenItem: (row: DraftRow, of: CollectionSchema) => {
      const read = unmask(ContentCollectionItemDraftFragment, row)
      return toItem(options, read, read.draftData, of)
    },
    parsePage: pageParser(options),
  }
}
