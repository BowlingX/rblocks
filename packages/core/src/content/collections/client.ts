import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import type * as z from 'zod'

import { chunk, memoize } from 'es-toolkit'

import type { ItemReferenceValue } from '#fields/reference/types.js'
import type { CollectionSchema } from '#schema/collection.js'

import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'

import type {
  CollectionCountArgs,
  CollectionFieldKey,
  CollectionFindArgs,
  CollectionInput,
  CollectionItem,
  CollectionWhere,
  ExpandedItem,
  ReferenceFieldKey,
} from './types.js'

import { iteratePages, type Page } from '../page.js'
import { type ContentSource, contentRequest } from '../source.js'
import { referencedCollections, withReferencedItems } from './expand.js'
import {
  ContentCollectionItemFragment,
  ContentCollectionItemsCountQuery,
  ContentCollectionItemsQuery,
  ContentCreateCollectionItemMutation,
  ContentDeleteCollectionItemMutation,
  ContentImportCollectionItemsMutation,
  ContentMoveCollectionItemMutation,
  ContentRestoreCollectionItemMutation,
  ContentUnpublishCollectionItemMutation,
  ContentUpdateCollectionItemMutation,
} from './operations.js'
import { pickFieldsSchema } from './pick-fields.js'

const COLLECTION_PAGE_MAX = 500
const IMPORT_CHUNK = 10_000

export interface CollectionClientOptions {
  /** Reads drafts instead of live items; the source's token needs `content:read`. */
  drafts?: boolean
  /** Called for an item whose stored data no longer fits the schema; it is left out of results. Defaults to a console warning. */
  onInvalidItem?: (id: string, error: z.ZodError) => void
}

type StoredRow = FragmentType<typeof ContentCollectionItemFragment> & {
  liveData?: unknown
  draftData?: unknown
  referencedItemsList?: readonly (StoredRow | null)[] | null
}

type WriteResult = { item?: { result?: StoredRow | null } | null }

const warnInvalid = (collection: string) => (id: string, error: z.ZodError) => {
  console.warn(
    `[rblocks] collection "${collection}": item ${id} no longer fits the schema and is skipped.`,
    error.issues,
  )
}

const pageSize = (first = 50) =>
  Math.min(Math.max(first, 1), COLLECTION_PAGE_MAX)

const orderOf = <C extends CollectionSchema>(args: CollectionFindArgs<C>) => ({
  sort: args.orderBy ?? null,
  desc: args.direction === 'desc',
  after: args.after ?? null,
})

/** The last row of a page when more follow; a full capped page may still be the last. */
function cursorAfter(rows: readonly StoredRow[], first: number) {
  const last = rows[Math.min(rows.length, first) - 1]
  const more = rows.length > first || rows.length === COLLECTION_PAGE_MAX
  return more && last ? unmask(ContentCollectionItemFragment, last).rowId : null
}

/** A collection's `find`: one page of items, holding only the read `fields` when it names them, with the items of the `expand` references. */
export type CollectionFind<C extends CollectionSchema> = <
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
  E extends K & ReferenceFieldKey<C> = never,
>(
  args?: CollectionFindArgs<C, K, E>,
) => Promise<Page<ExpandedItem<C, K, E>>>

/** `findOne`, `get`, `iterate` and `for await` over every item, built on a collection's `find`. */
export function collectionReads<C extends CollectionSchema>(
  find: CollectionFind<C>,
) {
  const findOne = async <
    K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
    E extends K & ReferenceFieldKey<C> = never,
  >(
    args: Omit<CollectionFindArgs<C, K, E>, 'first' | 'after'> = {},
  ) => (await find<K, E>({ ...args, first: 1 })).items[0] ?? null
  const iterate = <
    K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
    E extends K & ReferenceFieldKey<C> = never,
  >(
    args: Omit<CollectionFindArgs<C, K, E>, 'after'> = {},
  ) =>
    iteratePages((after) =>
      find<K, E>({ ...args, after, first: args.first ?? COLLECTION_PAGE_MAX }),
    )
  return {
    /** The first matching item, or null. */
    findOne,
    /** The item with this id, or null when it does not exist (or is not live for live reads). */
    get: (id: string) => findOne({ where: { $id: id } as CollectionWhere<C> }),
    /** Every matching item, page by page, e.g. for sitemaps and static params. */
    iterate,
    /** Every item, page by page: `for await (const item of collection)`. */
    [Symbol.asyncIterator]: () => iterate(),
  }
}

/**
 * Typed reads and writes for one collection. Reads return items whose data is
 * parsed with the collection's schema, so defaults and transforms apply.
 */
export function createCollectionClient<C extends CollectionSchema>(
  collection: C,
  source: ContentSource,
  options: CollectionClientOptions = {},
) {
  const published = !options.drafts
  const invalidReporter = (of: CollectionSchema) =>
    options.onInvalidItem ?? warnInvalid(of.name)

  const toItem = <K extends CollectionFieldKey<C> = CollectionFieldKey<C>>(
    row: StoredRow,
    data: unknown,
    schema: z.ZodType = collection.fields,
    of: CollectionSchema = collection,
  ) => {
    const fields = unmask(ContentCollectionItemFragment, row)
    const parsed = schema.safeParse(data)
    if (!parsed.success) {
      invalidReporter(of)(fields.rowId, parsed.error)
      return null
    }
    const item: CollectionItem<C, K> = {
      id: fields.rowId,
      data: parsed.data as CollectionItem<C, K>['data'],
      revision: fields.revision,
      status: fields.status ?? 'draft',
      orderIndex: fields.orderIndex ?? null,
      createdAt: fields.createdAt,
      updatedAt: fields.updatedAt,
      publishedAt: fields.publishedAt ?? null,
    }
    return item
  }

  const scope = (args: { where?: CollectionWhere<C>; search?: string }) => ({
    collection: collection.name,
    published,
    filter:
      args.where && Object.keys(args.where).length > 0 ? args.where : null,
    search: args.search || null,
  })

  const write = async <V>(
    document: TypedDocumentNode<WriteResult, V>,
    variables: V,
  ) => {
    const data = await contentRequest(source, document, variables)
    const row = data.item?.result
    const item = row ? toItem(row, row.draftData) : null
    if (!item) {
      throw new Error(
        `Collection "${collection.name}": the write returned no item that fits the schema.`,
      )
    }
    return item
  }

  const dataOf = (row: StoredRow) => (published ? row.liveData : row.draftData)

  const expansion = (fields: readonly string[] = []) => ({
    variables: { expand: [...fields], withExpand: fields.length > 0 },
    over(rows: readonly StoredRow[]) {
      const targets = new Map(
        referencedCollections(collection, fields).map((target) => [
          target.name,
          target,
        ]),
      )
      const byId = new Map(
        rows
          .flatMap((row) => row.referencedItemsList ?? [])
          .flatMap((row) =>
            row
              ? [[unmask(ContentCollectionItemFragment, row).rowId, row]]
              : [],
          ),
      )
      const itemOf = memoize(
        ({ id, collection: name }: ItemReferenceValue) => {
          const row = byId.get(id)
          const target = targets.get(name)
          return row && target
            ? toItem(row, dataOf(row), target.fields, target)
            : null
        },
        { getCacheKey: ({ id }) => id },
      )
      return <T extends { data: object }>(item: T) =>
        withReferencedItems(item, fields, itemOf)
    },
  })

  const find: CollectionFind<C> = async <
    K extends CollectionFieldKey<C>,
    E extends K & ReferenceFieldKey<C>,
  >(
    args: CollectionFindArgs<C, K, E> = {},
  ) => {
    const expand = expansion(args.expand)
    const first = pageSize(args.first)
    const paged = first > 1 && !(args.search && !args.orderBy)
    const data = await contentRequest(source, ContentCollectionItemsQuery, {
      ...scope(args),
      ...orderOf(args),
      first: paged ? Math.min(first + 1, COLLECTION_PAGE_MAX) : first,
      fields: args.fields ? [...args.fields] : null,
      ...expand.variables,
    })
    const rows: StoredRow[] = (data.collectionItemsList ?? []).filter(
      (row) => row !== null,
    )
    const schema = pickFieldsSchema(collection, args.fields)
    const expanded = expand.over(rows)
    const items = rows.slice(0, first).flatMap((row) => {
      const item = toItem<K>(row, dataOf(row), schema)
      return item ? [expanded(item)] : []
    })
    return {
      items: items as ExpandedItem<C, K, E>[],
      nextCursor: paged ? cursorAfter(rows, first) : null,
    }
  }

  return {
    collection,
    /** One page of items; pass `nextCursor` as `after` for the next. A search without `orderBy` returns a single page by relevance. */
    find,
    ...collectionReads(find),
    /** How many items match, counting up to `cap` + 1 so a larger result reads as "more than". */
    async count(args: CollectionCountArgs<C> = {}) {
      const data = await contentRequest(
        source,
        ContentCollectionItemsCountQuery,
        { ...scope(args), cap: args.cap ?? null },
      )
      return data.collectionItemsCount ?? 0
    },
    /** Adds an item; a sortable collection places it at `orderIndex`, or last. */
    create: (
      input: CollectionInput<C>,
      placement: { orderIndex?: string } = {},
    ) =>
      write(ContentCreateCollectionItemMutation, {
        collection: collection.name,
        data: collection.fields.parse(input),
        orderIndex: placement.orderIndex ?? null,
      }),
    /** Replaces an item's draft, provided it is still at `revision`. */
    update: (id: string, input: CollectionInput<C>, revision: number) =>
      write(ContentUpdateCollectionItemMutation, {
        id,
        data: collection.fields.parse(input),
        revision,
      }),
    /** Deletes an item's draft, provided it is still at `revision`; a publishable collection keeps it live until the deletion is published. */
    delete: (id: string, revision: number) =>
      write(ContentDeleteCollectionItemMutation, { id, revision }),
    /** Brings a deleted item's draft back, provided it is still at `revision`, with `input` as its data when given, e.g. to change a unique value another item took meanwhile. */
    restore: (id: string, revision: number, input?: CollectionInput<C>) =>
      write(ContentRestoreCollectionItemMutation, {
        id,
        revision,
        data: input === undefined ? null : collection.fields.parse(input),
      }),
    /** Moves an item of a sortable collection to a fractional order key, e.g. from `orderIndexBetween`. */
    move: (id: string, orderIndex: string) =>
      write(ContentMoveCollectionItemMutation, { id, orderIndex }),
    /** Queues taking a live item offline with the draft publish. Returns whether there was anything live to take offline. */
    async unpublish(id: string) {
      const data = await contentRequest(
        source,
        ContentUnpublishCollectionItemMutation,
        { id },
      )
      return Boolean(data.queueCollectionItemUnpublish?.result)
    },
    /** Adds items in order, in requests of up to 10,000. Every item is validated before the first request. Returns how many were added. */
    async import(inputs: readonly CollectionInput<C>[]) {
      const items = inputs.map((input) => collection.fields.parse(input))
      let added = 0
      for (const batch of chunk(items, IMPORT_CHUNK)) {
        // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
        const data = await contentRequest(
          source,
          ContentImportCollectionItemsMutation,
          { collection: collection.name, items: batch },
        )
        added += data.importCollectionItems?.result ?? 0
      }
      return added
    },
  }
}

export type CollectionClient<C extends CollectionSchema> = ReturnType<
  typeof createCollectionClient<C>
>
