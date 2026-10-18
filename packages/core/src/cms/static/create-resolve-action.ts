import { SpanStatusCode } from '@opentelemetry/api'

import type {
  NamedResolver,
  ResolveAction,
  ResolveRequest,
} from '#cms/external-data/types.js'

import { captureInput, withSpan } from '#observability'
import { resolveErrorOf } from '#schema/resolvers.js'
import { failureMessage } from '#utils/failure-message.js'
import { indexByName } from '#utils/index-by-name.js'

export interface ResolveActionOptions {
  /** How long one resolver may take before its request fails; 30 seconds by default. */
  timeoutMs?: number
}

// A page batches one request per resolver; the action is public, so its size is bounded.
export const MAX_RESOLVE_REQUESTS = 64
export const MAX_RESOLVE_INPUTS = 2_000

function assertWithinLimits(requests: readonly ResolveRequest[]) {
  if (requests.length > MAX_RESOLVE_REQUESTS) {
    throw new Error(
      `A resolve call takes at most ${MAX_RESOLVE_REQUESTS} requests`,
    )
  }
  let inputs = 0
  for (const request of requests) {
    if (!Array.isArray(request.inputs)) {
      throw new TypeError('Resolve request inputs must be a list')
    }
    inputs += request.inputs.length
  }
  if (inputs > MAX_RESOLVE_INPUTS) {
    throw new Error(`A resolve call takes at most ${MAX_RESOLVE_INPUTS} inputs`)
  }
}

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

/** A resolve action over the given resolvers; a request fails after `timeoutMs` even when its resolver ignores the abort signal. */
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
    assertWithinLimits(requests)
    const settled = await Promise.allSettled(
      requests.map(({ resolver: name, inputs, refresh }) =>
        withSpan(
          'rblocks.resolver',
          {
            'rblocks.resolver.name': name,
            'rblocks.resolver.input_count': inputs.length,
            'rblocks.resolver.refresh': refresh ?? false,
          },
          async (span) => {
            const resolver = registry.get(name)
            if (!resolver) throw new Error(`Resolver "${name}" not found`)
            if (!('inputSchema' in resolver))
              captureInput(span, 'rblocks.resolver.inputs', inputs)
            const result = await withDeadline(name, timeoutMs, (signal) =>
              resolver.adapter(inputs, { signal, refresh }),
            )
            const failures = result.filter(
              (value) => resolveErrorOf(value) !== undefined,
            ).length
            span.setAttribute('rblocks.resolver.result_count', result.length)
            span.setAttribute('rblocks.resolver.error_count', failures)
            if (failures) span.setStatus({ code: SpanStatusCode.ERROR })
            return result
          },
        ),
      ),
    )
    return settled.map((r) =>
      r.status === 'fulfilled'
        ? { data: r.value }
        : { error: failureMessage(r.reason) },
    )
  }
}
