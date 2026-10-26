import type {
  CollectionRegistry,
  CollectionSchema,
} from '#schema/collection.js'

import { parsePatch } from '#content/pick-schema.js'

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
import { keyedWrites } from './keyed-writes.js'
import {
  ContentCollectionItemsCountQuery,
  ContentCollectionItemsQuery,
  ContentCreateCollectionItemMutation,
  ContentDeleteCollectionItemMutation,
  ContentMoveCollectionItemMutation,
  ContentPatchCollectionItemMutation,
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
  type PageReader,
} from './page-reader.js'
import { type CollectionWrite, collectionWriter } from './send-write.js'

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

const outcomeOf = async <O>(written: Promise<{ outcome: O }>) =>
  (await written).outcome

function itemWrites<C extends CollectionSchema, R extends boolean>(
  collection: C,
  write: CollectionWrite<C, R>,
) {
  const parse = (input: CollectionInput<C>) => collection.fields.parse(input)

  return {
    /** Adds an item; a sortable collection places it at `orderIndex`, or last. */
    create: (
      input: CollectionInput<C>,
      placement: { orderIndex?: string } = {},
    ) =>
      outcomeOf(
        write(ContentCreateCollectionItemMutation, {
          collection: collection.name,
          data: parse(input),
          orderIndex: placement.orderIndex ?? null,
        }),
      ),
    /** Replaces an item's draft, provided it is still at `revision`. */
    update: (id: string, input: CollectionInput<C>, revision: number) =>
      outcomeOf(
        write(ContentUpdateCollectionItemMutation, {
          id,
          data: parse(input),
          revision,
        }),
      ),
    /** Replaces the top-level fields `input` names in an item's draft and keeps the others; an own `undefined` removes a field. With `revision` it refuses an item that changed since. */
    async patch(
      id: string,
      input: Partial<CollectionInput<C>>,
      revision?: number,
    ) {
      return await outcomeOf(
        write(ContentPatchCollectionItemMutation, {
          collection: collection.name,
          id,
          ...parsePatch(collection.fields, input),
          revision: revision ?? null,
        }),
      )
    },
    /** Deletes an item's draft at `revision` with its tree subtree; live items stay until the deletion is published. */
    delete: (id: string, revision: number) =>
      outcomeOf(write(ContentDeleteCollectionItemMutation, { id, revision })),
    /** Restores a deleted item's draft at `revision` with its deleted subtree; `input` replaces its data, `place` re-homes it when its parent is gone. */
    restore: (
      id: string,
      revision: number,
      input?: CollectionInput<C>,
      place?: RestorePlace,
    ) =>
      outcomeOf(
        write(ContentRestoreCollectionItemMutation, {
          id,
          revision,
          data: input === undefined ? null : parse(input),
          ...restoreVariables(place),
        }),
      ),
    /** Moves an item of a sortable collection to a fractional order key. */
    move: (id: string, orderIndex: string) =>
      outcomeOf(write(ContentMoveCollectionItemMutation, { id, orderIndex })),
  }
}

/** Typed reads and writes for one collection; read data is parsed with its schema. */
export function createCollectionClient<
  C extends CollectionSchema,
  R extends boolean = false,
>(
  collection: C,
  source: ContentSource,
  options: CollectionClientOptions & {
    /** Writes resolve to `{ id, revision }` receipts instead of reading the written item back, for a token with `content:write` alone. */
    receipts?: R
  } = {},
) {
  const reader = createPageReader(options)
  const find = collectionFind(collection, source, reader, options.collections)
  const write = collectionWriter(collection, source, reader, options.receipts)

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
    ...itemWrites(collection, write),
    ...keyedWrites(collection, source, write),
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
  }
}

export type CollectionClient<C extends CollectionSchema> = ReturnType<
  typeof createCollectionClient<C>
>
