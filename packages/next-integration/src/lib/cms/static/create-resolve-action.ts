import type { ExternalResolverRegistry, ResolveAction } from '@rblocks/core/cms'
import type { AdapterContext } from '@rblocks/core/schema/cms'

export function createResolveAction(
  resolvers: ExternalResolverRegistry,
): ResolveAction {
  return async (requests) => {
    const settled = await Promise.allSettled(
      requests.map(async ({ resolver: name, inputs }) => {
        const resolver = resolvers[name]
        if (!resolver) throw new Error(`Resolver "${name}" not found`)
        const context: AdapterContext = { signal: AbortSignal.timeout(30_000) }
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
