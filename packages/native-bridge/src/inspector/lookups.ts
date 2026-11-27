import type { LookupMode } from '@rblocks/core/schema'

import {
  createLookupClient,
  type LookupClient,
  LookupError,
  type LookupTransport,
} from '@rblocks/core/cms/lookups'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import type { JsonValue, LookupOption } from '#protocol'

import { BridgeError } from '#transport'

import { asJson } from './ui-schema-json.js'

const clients = new WeakMap<LookupTransport, LookupClient>()

const unaborted = new AbortController().signal

function clientOf(transport: LookupTransport | undefined) {
  if (!transport) {
    throw new BridgeError({
      code: 'unsupported',
      message: 'This page has no lookups',
    })
  }
  return getOrCreate(clients, transport, () => createLookupClient(transport))
}

function refusal(error: unknown, signal: AbortSignal) {
  if (signal.aborted) {
    return new BridgeError({
      code: 'rejected',
      message: 'A newer search of the lookup replaced this one',
    })
  }
  if (!(error instanceof LookupError)) return error
  return new BridgeError({ code: 'rejected', message: error.message })
}

async function answer(
  read: () => Promise<readonly unknown[]>,
  signal = unaborted,
) {
  try {
    return { options: asJson<LookupOption[]>(await read()) }
  } catch (error) {
    throw refusal(error, signal)
  }
}

interface LookupRef {
  lookup: string
  /** As the field using the lookup says, so a lookup only collection fields use loads the same way. */
  mode: LookupMode
}

/**
 * Native's lookups, through one lookup client per transport as the web's
 * lookup fields do: list and tree lookups load their options once and filter
 * locally, search results label later resolves and resolves share and chunk
 * their requests. A newer search of a lookup aborts the one before.
 */
export function createLookups(transport?: LookupTransport) {
  const searches = new Map<string, AbortController>()
  const handleOf = ({ lookup, mode }: LookupRef) =>
    clientOf(transport).handle(lookup, mode)
  return {
    search(request: LookupRef & { query: string; limit: number }) {
      searches.get(request.lookup)?.abort()
      const controller = new AbortController()
      searches.set(request.lookup, controller)
      return answer(
        () =>
          handleOf(request).search(
            request.query,
            controller.signal,
            request.limit,
          ),
        controller.signal,
      )
    },
    resolve(request: LookupRef & { values: JsonValue[] }) {
      return answer(() => handleOf(request).resolve(request.values, unaborted))
    },
  }
}
