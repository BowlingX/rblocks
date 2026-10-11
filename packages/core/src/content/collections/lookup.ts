import * as z from 'zod'

import type { Page } from '#content/page.js'
import type { CollectionSchema } from '#schema/collection.js'

import { LOOKUP_LIST_MAX } from '#schema/lookup-options.js'
import {
  defineLookup,
  defineLookupResolver,
  type LookupContract,
  type LookupOption,
} from '#schema/lookups.js'

import type {
  CollectionFindArgs,
  CollectionItem,
  CollectionWhere,
} from './types.js'

type CollectionLookupMode = 'search' | 'list'

const PREFIX = 'collection:'
const LIST_SUFFIX = ':list'

/** The lookup name of a collection's items: `collection:<name>`, with `:list` for list mode. */
export function collectionLookupName(
  collection: string,
  mode: CollectionLookupMode = 'search',
) {
  return `${PREFIX}${collection}${mode === 'list' ? LIST_SUFFIX : ''}`
}

/** The collection and mode a lookup name refers to, or null for other lookups. */
export function parseCollectionLookupName(lookup: string) {
  if (!lookup.startsWith(PREFIX)) return null
  const rest = lookup.slice(PREFIX.length)
  return rest.endsWith(LIST_SUFFIX)
    ? { collection: rest.slice(0, -LIST_SUFFIX.length), mode: 'list' as const }
    : { collection: rest, mode: 'search' as const }
}

/** A lookup over a collection's items storing the item id, for `field.lookup(…)`; `defineApp` resolves it for public registered collections. `list` suits small collections. */
export function collectionLookup<
  C extends CollectionSchema,
  const TMode extends CollectionLookupMode = 'search',
>(collection: C, options: { mode?: TMode } = {}) {
  const mode = options.mode ?? ('search' as TMode)
  return defineLookup({
    name: collectionLookupName(collection.name, mode),
    value: z.uuid(),
    mode,
  })
}

/** The reads a collection lookup resolves with: a collection client or the cached reads of `@rblocks/next/content`. */
export interface CollectionLookupReads<C extends CollectionSchema> {
  collection: C
  find(args: CollectionFindArgs<C>): Promise<Page<CollectionItem<C>>>
  iterate(
    args?: Omit<CollectionFindArgs<C>, 'after'>,
  ): AsyncIterable<CollectionItem<C>>
}

export interface CollectionLookupOptions<C extends CollectionSchema> {
  mode?: CollectionLookupMode
  /** Option label; defaults to the collection's title field. */
  label?: (item: CollectionItem<C>) => string
  description?: (item: CollectionItem<C>) => string | undefined
}

/** Resolves the `collectionLookup` of `reads.collection` with these reads. */
export function collectionLookupResolver<C extends CollectionSchema>(
  reads: CollectionLookupReads<C>,
  options: CollectionLookupOptions<C> = {},
) {
  const contract = collectionLookup(reads.collection, { mode: options.mode })
  const titleField = reads.collection.titleField
  const label =
    options.label ??
    ((item: CollectionItem<C>) =>
      String((item.data as Record<string, unknown>)[titleField] ?? item.id))
  const toOption = (item: CollectionItem<C>): LookupOption<string> => ({
    value: item.id,
    label: label(item),
    description: options.description?.(item),
  })

  if (contract.mode === 'list') {
    return defineLookupResolver(contract as LookupContract<z.ZodUUID, 'list'>, {
      async list() {
        const collected: LookupOption<string>[] = []
        for await (const item of reads.iterate()) {
          collected.push(toOption(item))
          if (collected.length >= LOOKUP_LIST_MAX) break
        }
        return collected
      },
    })
  }
  return defineLookupResolver(contract as LookupContract<z.ZodUUID, 'search'>, {
    async search(query, { limit }) {
      const page = await reads.find({
        search: query.trim() || undefined,
        first: limit,
      })
      return page.items.map(toOption)
    },
    async resolve(values) {
      if (values.length === 0) return []
      const page = await reads.find({
        where: { $id: { in: values } } as CollectionWhere<C>,
        first: values.length,
      })
      return page.items.map(toOption)
    },
  })
}
