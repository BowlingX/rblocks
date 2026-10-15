import type {
  ResolveAction,
  ResolveResponse,
} from '#cms/external-data/types.js'

import { responseDataAt } from '#cms/external-data/entry.js'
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

/** Splits a flush into calls the resolve action accepts, so a large list never trips its caps. */
function withinCaps(batches: ResolverBatch[]) {
  const calls: ResolverBatch[][] = [[]]
  let inputs = 0
  for (const [resolver, pending] of batches) {
    for (let start = 0; start < pending.length; start += MAX_RESOLVE_INPUTS) {
      const chunk = pending.slice(start, start + MAX_RESOLVE_INPUTS)
      const call = calls.at(-1)!
      if (
        call.length === MAX_RESOLVE_REQUESTS ||
        inputs + chunk.length > MAX_RESOLVE_INPUTS
      ) {
        calls.push([[resolver, chunk]])
        inputs = chunk.length
      } else {
        call.push([resolver, chunk])
        inputs += chunk.length
      }
    }
  }
  return calls.filter((call) => call.length > 0)
}

function settleBatch(
  pending: PendingCall[],
  response: ResolveResponse | undefined,
) {
  pending.forEach((call, index) => call.settle(response, index))
}

/**
 * One `ResolveAction` call per resolver per microtask, since a resolver handed
 * every input at once can issue a single request for all of them. Dedupe lives
 * here rather than in React's `cache` so it holds wherever the renderer runs,
 * not only inside a request that provides a cache scope.
 */
export function createResolveBatcher(
  resolve: ResolveAction,
): (
  resolverName: string,
  input: unknown,
  inputJson: string,
) => Promise<unknown> {
  const inFlight = new Map<string, Map<string, Promise<unknown>>>()
  let queued = new Map<string, PendingCall[]>()
  let scheduled = false

  function send(batches: ResolverBatch[]) {
    resolve(
      batches.map(([resolver, calls]) => ({
        resolver,
        inputs: calls.map((call) => call.input),
      })),
    ).then(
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

  function flush() {
    const batches = [...queued]
    queued = new Map()
    scheduled = false
    for (const call of withinCaps(batches)) send(call)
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

  return (resolverName, input, inputJson) => {
    let byInput = inFlight.get(resolverName)
    if (!byInput) {
      byInput = new Map()
      inFlight.set(resolverName, byInput)
    }
    const existing = byInput.get(inputJson)
    if (existing) return existing

    const pending = enqueue(resolverName, input)
    byInput.set(inputJson, pending)
    return pending
  }
}
