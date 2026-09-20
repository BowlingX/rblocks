import type {
  ExternalResolver,
  ExternalResolverRegistry,
  ResolveAction,
} from '../external-data/index.js'

export function resolveActionFrom(
  resolvers: Record<string, ExternalResolver> | ExternalResolverRegistry,
): ResolveAction {
  return async (requests) =>
    Promise.all(
      requests.map(async ({ resolver: name, inputs, refresh }) => {
        const resolver = resolvers[name]
        if (!resolver) throw new Error(`Resolver "${name}" not found`)
        const data = await resolver(inputs, {
          signal: AbortSignal.timeout(30_000),
          refresh,
        })
        return { data }
      }),
    )
}
