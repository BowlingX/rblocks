import type { AdapterContext } from '@/lib/schema/cms'
import type { ExternalResolverRegistry, ResolveAction } from '../external-data'

export function createResolveAction(
  resolvers: ExternalResolverRegistry,
): ResolveAction {
  return async (resolverName, inputs) => {
    const resolver = resolvers[resolverName]
    if (!resolver) throw new Error(`Resolver "${resolverName}" not found`)
    const context: AdapterContext = { signal: AbortSignal.timeout(30_000) }
    return resolver(inputs, context)
  }
}
