import type { NamedResolver, ResolveAction } from '#cms/external-data/types.js'
import type { AdapterContext } from '#schema'

import { indexByName } from '#utils/index-by-name.js'

export function createResolveAction(
  resolvers: readonly NamedResolver[],
): ResolveAction {
  const registry = indexByName(
    resolvers,
    (resolver) => resolver.name,
    'Resolver',
  )
  return async (requests) => {
    const settled = await Promise.allSettled(
      requests.map(async ({ resolver: name, inputs, refresh }) => {
        const resolver = registry.get(name)
        if (!resolver) throw new Error(`Resolver "${name}" not found`)
        const context: AdapterContext = {
          signal: AbortSignal.timeout(30_000),
          refresh,
        }
        return await resolver.adapter(inputs, context)
      }),
    )
    return settled.map((r) =>
      r.status === 'fulfilled'
        ? { data: r.value }
        : {
            error:
              r.reason instanceof Error ? r.reason.message : String(r.reason),
          },
    )
  }
}
