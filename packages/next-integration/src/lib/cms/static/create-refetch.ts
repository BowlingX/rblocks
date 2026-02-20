import type { ResolverContext } from '@/lib/schema/cms'
import type { ExternalResolverRegistry } from '../external-data'
import type { RefetchAction } from './renderer'

export function createRefetchAction(
  resolvers: ExternalResolverRegistry,
  services: Record<string, unknown> = {},
): RefetchAction {
  return async (resolverName, input) => {
    const resolver = resolvers[resolverName]
    if (!resolver) throw new Error(`Resolver "${resolverName}" not found`)
    const context: ResolverContext = {
      signal: AbortSignal.timeout(30_000),
      services,
    }
    const results = await resolver([input], context)
    return results[0]
  }
}
