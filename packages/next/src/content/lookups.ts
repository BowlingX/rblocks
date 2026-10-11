import type { CollectionRegistry, LookupResolver } from '@rblocks/core/schema'
import type * as z from 'zod'

import {
  collectionLookupResolver,
  parseCollectionLookupName,
} from '@rblocks/core/content'
import { collectLookupFields } from '@rblocks/core/schema'

import { cachedCollection } from './collections.js'

/** Resolvers for the lookups over public collections that the schemas use and the app leaves to rblocks, reading cached live items. */
export function collectionLookupResolvers(
  appId: string,
  provided: readonly LookupResolver[],
  schemas: Readonly<Record<string, z.ZodType>>,
  collections: CollectionRegistry,
) {
  const resolvers = new Map<string, LookupResolver>(
    provided.map((resolver) => [resolver.contract.name, resolver]),
  )
  const added: LookupResolver[] = []
  for (const schema of Object.values(schemas)) {
    for (const field of collectLookupFields(schema)) {
      const target = parseCollectionLookupName(field.lookup)
      const collection = target ? collections[target.collection] : undefined
      if (!target || !collection?.publicRead || resolvers.has(field.lookup)) {
        continue
      }
      const resolver = collectionLookupResolver(
        cachedCollection(appId, collection),
        { mode: target.mode },
      ) as LookupResolver
      resolvers.set(field.lookup, resolver)
      added.push(resolver)
    }
  }
  return added
}
