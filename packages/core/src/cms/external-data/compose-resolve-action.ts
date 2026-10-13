import { createResolveAction } from '#cms/static/create-resolve-action.js'
import { failureMessage } from '#utils/failure-message.js'

import type {
  NamedResolver,
  ResolveAction,
  ResolveRequest,
  ResolveResponse,
} from './types.js'

async function forward(
  base: ResolveAction | undefined,
  requests: ResolveRequest[],
): Promise<ResolveResponse[]> {
  if (requests.length === 0 || !base) return []
  try {
    return await base(requests)
  } catch (error) {
    const message = failureMessage(error)
    return requests.map(() => ({ error: message }))
  }
}

/**
 * Handles requests for resolvers in `overrides` locally and forwards the rest
 * to `base`, preserving order and per-request errors: how the editor resolves
 * built-in fields client-side while app resolvers keep flowing to the action.
 */
export function composeResolveAction(
  base: ResolveAction | undefined,
  overrides: readonly NamedResolver[],
): ResolveAction {
  const resolveLocally = createResolveAction(overrides)
  const localNames = new Set(overrides.map((resolver) => resolver.name))
  const isLocal = (request: ResolveRequest) => localNames.has(request.resolver)
  return async (requests) => {
    const [local, forwarded] = await Promise.all([
      resolveLocally(requests.filter((request) => isLocal(request))),
      forward(
        base,
        requests.filter((request) => !isLocal(request)),
      ),
    ])
    const nextLocal = local.values()
    const nextForwarded = forwarded.values()
    return requests.map((request) =>
      isLocal(request)
        ? nextLocal.next().value!
        : (nextForwarded.next().value ?? {
            error: `Resolver "${request.resolver}" not found`,
          }),
    )
  }
}
