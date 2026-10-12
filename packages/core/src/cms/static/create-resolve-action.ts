import type { NamedResolver, ResolveAction } from '#cms/external-data/types.js'

import { indexByName } from '#utils/index-by-name.js'

export interface ResolveActionOptions {
  /** How long one resolver may take before its request fails; 30 seconds by default. */
  timeoutMs?: number
}

/** Runs `run` with a signal that aborts after `timeoutMs`, failing then even when `run` ignores it. */
async function withDeadline<T>(
  name: string,
  timeoutMs: number,
  run: (signal: AbortSignal) => Promise<T>,
) {
  const controller = new AbortController()
  const timer = setTimeout(
    () => controller.abort(new Error(`Resolver "${name}" timed out`)),
    timeoutMs,
  )
  const timedOut = new Promise<never>((_, reject) => {
    controller.signal.addEventListener(
      'abort',
      () => reject(controller.signal.reason),
      { once: true },
    )
  })
  try {
    return await Promise.race([run(controller.signal), timedOut])
  } finally {
    clearTimeout(timer)
  }
}

/** A resolve action over the given resolvers. Each request gets a signal that aborts after `timeoutMs`; a resolver that ignores it still fails its request then. */
export function createResolveAction(
  resolvers: readonly NamedResolver[],
  { timeoutMs = 30_000 }: ResolveActionOptions = {},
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
        return await withDeadline(name, timeoutMs, (signal) =>
          resolver.adapter(inputs, { signal, refresh }),
        )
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
