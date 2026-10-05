import type { AdapterContext } from '#schema'

import { indexByName } from '#utils/index-by-name.js'

import type {
  NamedResolver,
  ResolveAction,
  ResolveRequest,
  ResolveResponse,
} from './types.js'

/**
 * Handles requests for resolvers in `overrides` locally and forwards the rest
 * to `base`, preserving order and per-request errors: how the editor resolves
 * built-in fields client-side while app resolvers keep flowing to the action.
 */
export function composeResolveAction(
  base: ResolveAction | undefined,
  overrides: readonly NamedResolver[],
): ResolveAction {
  const local = indexByName(overrides, (resolver) => resolver.name, 'Resolver')
  return async (requests) => {
    const results = Array.from<ResolveResponse>({ length: requests.length })
    const forwardIndices: number[] = []
    const forwardRequests: ResolveRequest[] = []
    const localWork: Array<Promise<void>> = []
    const signal = AbortSignal.timeout(30_000)

    requests.forEach((request, index) => {
      const override = local.get(request.resolver)?.adapter
      if (!override) {
        forwardIndices.push(index)
        forwardRequests.push(request)
        return
      }
      const context: AdapterContext = { signal, refresh: request.refresh }
      localWork.push(
        (async () => {
          try {
            results[index] = { data: await override(request.inputs, context) }
          } catch (error) {
            results[index] = {
              error: error instanceof Error ? error.message : String(error),
            }
          }
        })(),
      )
    })

    const forwardedWork: Promise<ResolveResponse[]> =
      forwardRequests.length > 0 && base
        ? base(forwardRequests).catch((error: unknown) =>
            forwardRequests.map(() => ({
              error: error instanceof Error ? error.message : String(error),
            })),
          )
        : Promise.resolve<ResolveResponse[]>([])

    const [forwarded] = await Promise.all([
      forwardedWork,
      Promise.all(localWork),
    ])

    forwardIndices.forEach((originalIndex, forwardedIndex) => {
      results[originalIndex] = forwarded[forwardedIndex] ?? {
        error: `Resolver "${requests[originalIndex]!.resolver}" not found`,
      }
    })

    return results
  }
}
