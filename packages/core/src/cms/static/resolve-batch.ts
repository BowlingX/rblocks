import { trace } from '@opentelemetry/api'

import type {
  ResolveAction,
  ResolveResponse,
} from '#cms/external-data/types.js'

import { responseDataAt } from '#cms/external-data/entry.js'
import { withSpan } from '#observability'
import { failureMessage } from '#utils/failure-message.js'

import {
  MAX_RESOLVE_INPUTS,
  MAX_RESOLVE_REQUESTS,
} from './create-resolve-action.js'

interface PendingCall {
  input: unknown
  settle: (response: ResolveResponse | undefined, index: number) => void
}

type ResolverBatch = [resolver: string, calls: PendingCall[]]

function* withinCaps(batches: ResolverBatch[]): Generator<ResolverBatch[]> {
  let call: ResolverBatch[] = []
  let inputs = 0
  for (const [resolver, pending] of batches) {
    for (let start = 0; start < pending.length; start += MAX_RESOLVE_INPUTS) {
      const chunk = pending.slice(start, start + MAX_RESOLVE_INPUTS)
      if (
        call.length === MAX_RESOLVE_REQUESTS ||
        inputs + chunk.length > MAX_RESOLVE_INPUTS
      ) {
        yield call
        call = []
        inputs = 0
      }
      call.push([resolver, chunk])
      inputs += chunk.length
    }
  }
  if (call.length > 0) yield call
}

function settleBatch(
  pending: PendingCall[],
  response: ResolveResponse | undefined,
) {
  pending.forEach((call, index) => call.settle(response, index))
}

function send(resolve: ResolveAction, batches: ResolverBatch[]) {
  Promise.resolve()
    .then(() =>
      withSpan(
        'rblocks.resolver.batch',
        {
          'rblocks.resolver.count': batches.length,
          'rblocks.resolver.input_count': batches.reduce(
            (sum, [, calls]) => sum + calls.length,
            0,
          ),
        },
        () =>
          resolve(
            batches.map(([resolver, calls]) => ({
              resolver,
              inputs: calls.map((call) => call.input),
            })),
          ),
      ),
    )
    .then(
      (responses) =>
        batches.forEach(([, calls], index) => {
          settleBatch(calls, responses[index])
        }),
      (error: unknown) => {
        const message = failureMessage(error)
        for (const [, calls] of batches) settleBatch(calls, { error: message })
      },
    )
}

/**
 * One `ResolveAction` call per resolver per microtask, since a resolver handed
 * every input at once can issue a single request for all of them. Dedupe lives
 * here rather than in React's `cache` so it holds wherever the renderer runs,
 * not only inside a request that provides a cache scope.
 */
export function createResolveBatcher(resolve: ResolveAction) {
  const inFlight = new Map<string, Map<string, Promise<unknown>>>()
  let queued = new Map<string, PendingCall[]>()
  let scheduled = false
  const lookups = { count: 0, hits: 0 }

  function flush() {
    const batches = [...queued]
    queued = new Map()
    scheduled = false
    for (const call of withinCaps(batches)) send(resolve, call)
  }

  function enqueue(resolverName: string, input: unknown): Promise<unknown> {
    return new Promise((resolveCall, rejectCall) => {
      const calls = queued.get(resolverName) ?? []
      calls.push({
        input,
        settle: (response, index) => {
          try {
            resolveCall(responseDataAt(response, index))
          } catch (error) {
            rejectCall(error)
          }
        },
      })
      queued.set(resolverName, calls)

      if (!scheduled) {
        scheduled = true
        queueMicrotask(flush)
      }
    })
  }

  return (resolverName: string, input: unknown, inputJson: string) => {
    let byInput = inFlight.get(resolverName)
    if (!byInput) {
      byInput = new Map()
      inFlight.set(resolverName, byInput)
    }
    const existing = byInput.get(inputJson)
    lookups.count++
    if (existing) lookups.hits++
    trace.getActiveSpan()?.setAttributes({
      'rblocks.resolver_cache.lookups': lookups.count,
      'rblocks.resolver_cache.hits': lookups.hits,
    })
    if (existing) return existing

    const pending = enqueue(resolverName, input)
    byInput.set(inputJson, pending)
    return pending
  }
}
