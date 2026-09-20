import type {
  ExternalResolverRegistry,
  ResolveAction,
} from '#cms/external-data/types.js'
import type { AdapterContext } from '#schema'

export function createResolveAction(
  resolvers: ExternalResolverRegistry,
): ResolveAction {
  return async (requests) => {
    const settled = await Promise.allSettled(
      requests.map(({ resolver: name, inputs, refresh }) => {
        const resolver = resolvers[name]
        if (!resolver) throw new Error(`Resolver "${name}" not found`)
        const context: AdapterContext = {
          signal: AbortSignal.timeout(30_000),
          refresh,
        }
        return resolver(inputs, context)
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
