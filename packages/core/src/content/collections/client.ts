import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { chunk } from 'es-toolkit'

import type {
  CollectionRegistry,
  CollectionSchema,
} from '#schema/collection.js'

import type { Page } from '../page.js'
import type {
  CollectionCountArgs,
  CollectionFieldKey,
  CollectionFindArgs,
  CollectionInput,
  CollectionItem,
  ExpandedItem,
  ExpandEntry,
  ReferrersEntry,
  WithReferrers,
} from './types.js'

import { pagedReads } from '../reads.js'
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
  ContentPublishCollectionItemMutation,
  ContentRestoreCollectionItemMutation,
  ContentUnpublishCollectionItemMutation,
  ContentUpdateCollectionItemMutation,
} from './operations.js'
import {
  type CollectionClientOptions,
  createPageReader,
  filterVariables,
  pageVariables,
  type DraftRow,
} from './page-reader.js'

const IMPORT_CHUNK = 10_000

type WriteResult = { item?: { result?: DraftRow | null } | null }

/** A collection's `find`: one page of items with their `expand` and `referencedBy` reads. */
export type CollectionFind<C extends CollectionSchema> = <
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
  const E extends ExpandEntry<C, K> = never,
  const R extends Record<string, ReferrersEntry> = never,
>(
  args?: CollectionFindArgs<C, K, E, R>,
) => Promise<Page<WithReferrers<ExpandedItem<C, K, E>, R>>>

export interface CollectionReads<C extends CollectionSchema> {
  findOne<
    K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
    const E extends ExpandEntry<C, K> = never,
    const R extends Record<string, ReferrersEntry> = never,
  >(
    args?: Omit<CollectionFindArgs<C, K, E, R>, 'first' | 'after'>,
  ): Promise<WithReferrers<ExpandedItem<C, K, E>, R> | null>
  /** Null when missing or, for live reads, not live. */
  get(id: string): Promise<CollectionItem<C> | null>
  /** Every matching item, page by page. */
  iterate<
    K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
    const E extends ExpandEntry<C, K> = never,
    const R extends Record<string, ReferrersEntry> = never,
  >(
    args?: Omit<CollectionFindArgs<C, K, E, R>, 'after' | 'offset'>,
  ): AsyncGenerator<WithReferrers<ExpandedItem<C, K, E>, R>>
  [Symbol.asyncIterator](): AsyncGenerator<CollectionItem<C>>
}

/** `findOne`, `get`, `iterate` and `for await` built on a collection's `find`. */
export const collectionReads = <C extends CollectionSchema>(
  find: CollectionFind<C>,
) => pagedReads(find as never) as CollectionReads<C>

/** Where a restored tree item goes when its parent is gone. */
export type RestorePlace = { parentId: string } | { toRoot: true }

export function restoreVariables(place: RestorePlace | undefined) {
  return {
    parentId: place && 'parentId' in place ? place.parentId : null,
    toRoot: place !== undefined && 'toRoot' in place,
  }
}

type PageReader = ReturnType<typeof createPageReader>

function collectionFind<C extends CollectionSchema>(
  collection: C,
  source: ContentSource,
  reader: PageReader,
  registry: CollectionRegistry | undefined,
) {
  const find: CollectionFind<C> = async <
    K extends CollectionFieldKey<C>,
    const E extends ExpandEntry<C, K>,
    const R extends Record<string, ReferrersEntry>,
  >(
    args: CollectionFindArgs<C, K, E, R> = {},
  ) => {
    const expand = expandPaths(collection, args.expand ?? [])
    const referrers = referrerReads(collection, args.referencedBy, registry)
    const data = await contentRequest(source, ContentCollectionItemsQuery, {
      collection: collection.name,
      published: reader.published,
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
  return find
}

function writtenItem<C extends CollectionSchema>(
  reader: PageReader,
  collection: C,
  data: WriteResult,
) {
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

function itemWrites<C extends CollectionSchema>(
  collection: C,
  source: ContentSource,
  reader: PageReader,
) {
  const write = async <V>(
    document: TypedDocumentNode<WriteResult, V>,
    variables: V,
  ) =>
    writtenItem(
      reader,
      collection,
      await contentRequest(source, document, variables),
    )
  const parse = (input: CollectionInput<C>) => collection.fields.parse(input)

  return {
    /** Adds an item; a sortable collection places it at `orderIndex`, or last. */
    create: (
      input: CollectionInput<C>,
      placement: { orderIndex?: string } = {},
    ) =>
      write(ContentCreateCollectionItemMutation, {
        collection: collection.name,
        data: parse(input),
        orderIndex: placement.orderIndex ?? null,
      }),
    /** Replaces an item's draft, provided it is still at `revision`. */
    update: (id: string, input: CollectionInput<C>, revision: number) =>
      write(ContentUpdateCollectionItemMutation, {
        id,
        data: parse(input),
        revision,
      }),
    /** Deletes an item's draft at `revision` with its tree subtree; live items stay until the deletion is published. */
    delete: (id: string, revision: number) =>
      write(ContentDeleteCollectionItemMutation, { id, revision }),
    /** Restores a deleted item's draft at `revision` with its deleted subtree; `input` replaces its data, `place` re-homes it when its parent is gone. */
    restore: (
      id: string,
      revision: number,
      input?: CollectionInput<C>,
      place?: RestorePlace,
    ) =>
      write(ContentRestoreCollectionItemMutation, {
        id,
        revision,
        data: input === undefined ? null : parse(input),
        ...restoreVariables(place),
      }),
    /** Moves an item of a sortable collection to a fractional order key. */
    move: (id: string, orderIndex: string) =>
      write(ContentMoveCollectionItemMutation, { id, orderIndex }),
  }
}

/** Typed reads and writes for one collection; read data is parsed with its schema. */
export function createCollectionClient<C extends CollectionSchema>(
  collection: C,
  source: ContentSource,
  options: CollectionClientOptions = {},
) {
  const reader = createPageReader(options)
  const find = collectionFind(collection, source, reader, options.collections)

  return {
    collection,
    /** One page of items; pass `nextCursor` as `after` for the next. Relevance-ordered searches return one page. */
    find,
    ...collectionReads(find),
    /** Matching items, counted up to `cap` + 1. */
    async count(args: CollectionCountArgs<C> = {}) {
      const data = await contentRequest(
        source,
        ContentCollectionItemsCountQuery,
        {
          collection: collection.name,
          published: reader.published,
          ...filterVariables(args),
          cap: args.cap ?? null,
        },
      )
      return data.collectionItemsCount ?? 0
    },
    ...itemWrites(collection, source, reader),
    /** Queues making the draft live with the next publish; on a live item it drops a queued unpublish. False when nothing was queued. */
    async publish(id: string) {
      const data = await contentRequest(
        source,
        ContentPublishCollectionItemMutation,
        { id },
      )
      return Boolean(data.queueCollectionItemPublish?.result)
    },
    /** Queues taking a live item offline with the next publish; false when nothing was live. */
    async unpublish(id: string) {
      const data = await contentRequest(
        source,
        ContentUnpublishCollectionItemMutation,
        { id },
      )
      return Boolean(data.queueCollectionItemUnpublish?.result)
    },
    /** Adds items in order, 10,000 per request, validating all before the first; returns the added count. */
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
