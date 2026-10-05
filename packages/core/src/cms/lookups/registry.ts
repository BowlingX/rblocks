import type * as z from 'zod'

import { collectLookupFields, type LookupResolver } from '#schema'
import { indexByName } from '#utils/index-by-name.js'

import type { LookupRegistry } from './types.js'

export function createLookupRegistry(
  resolvers: readonly LookupResolver[],
): LookupRegistry {
  return indexByName(resolvers, (resolver) => resolver.contract.name, 'Lookup')
}

/** One line per field whose lookup has no registered resolver, keyed by the schema that owns it. */
export function missingLookups(
  registry: LookupRegistry,
  schemas: Readonly<Record<string, z.ZodType>>,
) {
  return Object.entries(schemas).flatMap(([owner, schema]) =>
    collectLookupFields(schema)
      .filter((field) => !registry.has(field.lookup))
      .map(
        (field) =>
          `"${owner}" field "${field.path.join('.')}" uses lookup "${field.lookup}"`,
      ),
  )
}
