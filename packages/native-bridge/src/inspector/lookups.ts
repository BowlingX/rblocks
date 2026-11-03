import type { SchemaRegistry } from '@rblocks/core/cms'

import {
  createLookupClient,
  type LookupClient,
  LookupError,
  type LookupTransport,
} from '@rblocks/core/cms/lookups'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { collectLookupFields, type LookupMode } from '@rblocks/core/schema'

import type { JsonValue, LookupOption } from '#protocol'

import { BridgeError } from '#transport'

import { asJson } from './ui-schema-json.js'

const clients = new WeakMap<LookupTransport, LookupClient>()

const lookupModes = new WeakMap<SchemaRegistry, Map<string, LookupMode>>()

const unaborted = new AbortController().signal

function modesOf(registry: SchemaRegistry) {
  return getOrCreate(
    lookupModes,
    registry,
    () =>
      new Map(
        Object.values(registry).flatMap(({ props }) =>
          collectLookupFields(props).map(({ lookup, mode }) => [lookup, mode]),
        ),
      ),
  )
}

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

/**
 * Native's lookups, through one lookup client per transport as the web's
 * lookup fields do: list and tree lookups load their options once and filter
 * locally, search results label later resolves and resolves share and chunk
 * their requests. A newer search of a lookup aborts the one before.
 */
export function createLookups(
  transport: LookupTransport | undefined,
  registry: SchemaRegistry,
) {
  const searches = new Map<string, AbortController>()
  const handleOf = (lookup: string) =>
    clientOf(transport).handle(
      lookup,
      modesOf(registry).get(lookup) ?? 'search',
    )
  return {
    search({
      lookup,
      query,
      limit,
    }: {
      lookup: string
      query: string
      limit: number
    }) {
      searches.get(lookup)?.abort()
      const controller = new AbortController()
      searches.set(lookup, controller)
      return answer(
        () => handleOf(lookup).search(query, controller.signal, limit),
        controller.signal,
      )
    },
    resolve({ lookup, values }: { lookup: string; values: JsonValue[] }) {
      return answer(() => handleOf(lookup).resolve(values, unaborted))
    },
  }
}
