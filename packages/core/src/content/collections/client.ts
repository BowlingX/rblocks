import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { chunk } from 'es-toolkit'

import type { CollectionSchema } from '#schema/collection.js'

import type {
  CollectionCountArgs,
  CollectionFieldKey,
  CollectionFindArgs,
  CollectionInput,
  CollectionItem,
  CollectionWhere,
  ExpandedItem,
  ExpandPath,
  ReferrersEntry,
  WithReferrers,
} from './types.js'

import { iteratePages, type Page } from '../page.js'
import { type ContentSource, contentRequest } from '../source.js'
import {
  expandPaths,
  expandVariables,
  referencedByVariables,
  referrerReads,
} from './expand.js'
import {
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
import {
  COLLECTION_PAGE_MAX,
  type CollectionClientOptions,
  createPageReader,
  filterVariables,
  pageVariables,
  type DraftRow,
} from './page-reader.js'

const IMPORT_CHUNK = 10_000

type WriteResult = { item?: { result?: DraftRow | null } | null }

/** A collection's `find`: one page of items, holding only the read `fields` when it names them, with the items of the `expand` references and the items `referencedBy` reads. */
export type CollectionFind<C extends CollectionSchema> = <
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
  E extends ExpandPath<C, K> = never,
  const R extends Record<string, ReferrersEntry> = never,
>(
  args?: CollectionFindArgs<C, K, E, R>,
) => Promise<Page<WithReferrers<ExpandedItem<C, K, E>, R>>>

/** `findOne`, `get`, `iterate` and `for await` over every item, built on a collection's `find`. */
export function collectionReads<C extends CollectionSchema>(
  find: CollectionFind<C>,
) {
  const findOne = async <
    K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
    E extends ExpandPath<C, K> = never,
    const R extends Record<string, ReferrersEntry> = never,
  >(
    args: Omit<CollectionFindArgs<C, K, E, R>, 'first' | 'after'> = {},
  ) => (await find<K, E, R>({ ...args, first: 1 })).items[0] ?? null
  const iterate = <
    K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
    E extends ExpandPath<C, K> = never,
    const R extends Record<string, ReferrersEntry> = never,
  >(
    args: Omit<CollectionFindArgs<C, K, E, R>, 'after'> = {},
  ) =>
    iteratePages((after) =>
      find<K, E, R>({
        ...args,
        after,
        first: args.first ?? COLLECTION_PAGE_MAX,
      }),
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

/** Where a restored item of a tree goes when its parent is gone: below another item, or at the top level. */
export type RestorePlace = { parentId: string } | { toRoot: true }

/** The location variables of a restore. */
export function restoreVariables(place: RestorePlace | undefined) {
  return {
    parentId: place && 'parentId' in place ? place.parentId : null,
    toRoot: place !== undefined && 'toRoot' in place,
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
  const reader = createPageReader(options)
  const { published } = reader

  const scope = (args: { where?: CollectionWhere<C>; search?: string }) => ({
    collection: collection.name,
    published,
    ...filterVariables(args),
  })

  const write = async <V>(
    document: TypedDocumentNode<WriteResult, V>,
    variables: V,
  ) => {
    const data = await contentRequest(source, document, variables)
    const row = data.item?.result
    const item = row
      ? (reader.writtenItem(row, collection) as CollectionItem<C> | null)
      : null
    if (!item) {
      throw new Error(
        `Collection "${collection.name}": the write returned no item that fits the schema.`,
      )
    }
    return item
  }

  const find: CollectionFind<C> = async <
    K extends CollectionFieldKey<C>,
    E extends ExpandPath<C, K>,
    const R extends Record<string, ReferrersEntry>,
  >(
    args: CollectionFindArgs<C, K, E, R> = {},
  ) => {
    const expand = expandPaths(collection, args.expand ?? [])
    const referrers = referrerReads(
      collection,
      args.referencedBy,
      options.collections,
    )
    const data = await contentRequest(source, ContentCollectionItemsQuery, {
      collection: collection.name,
      published,
      ...pageVariables(args),
      fields: args.fields ? [...args.fields] : null,
      ...expandVariables(expand),
      ...referencedByVariables(referrers),
    })
    return reader.parsePage(collection, data.collectionItemsList, {
      ...args,
      expand,
      referrers,
    }) as Page<WithReferrers<ExpandedItem<C, K, E>, R>>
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
    /** Deletes an item's draft, provided it is still at `revision`, with the items below it in a tree; a publishable collection keeps them live until the deletion is published. */
    delete: (id: string, revision: number) =>
      write(ContentDeleteCollectionItemMutation, { id, revision }),
    /** Brings a deleted item's draft back, provided it is still at `revision`, with the items of a tree deleted with it; `input` replaces its data, e.g. to change a unique value another item took meanwhile, and `place` puts it elsewhere when its parent is gone. */
    restore: (
      id: string,
      revision: number,
      input?: CollectionInput<C>,
      place?: RestorePlace,
    ) =>
      write(ContentRestoreCollectionItemMutation, {
        id,
        revision,
        data: input === undefined ? null : collection.fields.parse(input),
        ...restoreVariables(place),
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
