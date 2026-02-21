import type { ResolverContext } from '@/lib/schema/cms'
import type { ExternalResolverRegistry, ResolveAction } from '../external-data'

export function createResolveAction<TServices>(
  resolvers: ExternalResolverRegistry<TServices>,
  services: TServices,
): ResolveAction {
  return async (resolverName, inputs) => {
    const resolver = resolvers[resolverName]
    if (!resolver) throw new Error(`Resolver "${resolverName}" not found`)
    const context: ResolverContext = {
      signal: AbortSignal.timeout(30_000),
      services,
    }
    return resolver(inputs, context)
  }
}
