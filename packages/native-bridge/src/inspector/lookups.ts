import {
  LOOKUP_LIMIT_MAX,
  LOOKUP_RESOLVE_MAX,
  LookupError,
  type LookupRequest,
  type LookupTransport,
} from '@rblocks/core/cms/lookups'

import type { JsonValue, LookupOption } from '#protocol'

import { BridgeError } from '#transport'

import { asJson } from './node-form.js'

function requireTransport(transport: LookupTransport | undefined) {
  if (!transport) {
    throw new BridgeError({
      code: 'unsupported',
      message: 'This page has no lookups',
    })
  }
  return transport
}

async function run(
  transport: LookupTransport | undefined,
  request: LookupRequest,
) {
  const lookup = requireTransport(transport)
  try {
    const { options } = await lookup(request, new AbortController().signal)
    return { options: asJson<LookupOption[]>(options) }
  } catch (error) {
    if (!(error instanceof LookupError)) throw error
    throw new BridgeError({ code: 'rejected', message: error.message })
  }
}

/** Searches a lookup's options, at most as many as a lookup answers with. */
export function searchLookup(
  transport: LookupTransport | undefined,
  { lookup, query, limit }: { lookup: string; query: string; limit: number },
) {
  return run(transport, {
    op: 'search',
    lookup,
    query,
    limit: Math.min(limit, LOOKUP_LIMIT_MAX),
  })
}

/** The options of stored values, for as many values as a lookup resolves at once. */
export function resolveLookup(
  transport: LookupTransport | undefined,
  { lookup, values }: { lookup: string; values: JsonValue[] },
) {
  if (values.length === 0) return { options: [] }
  return run(transport, {
    op: 'resolve',
    lookup,
    values: values.slice(0, LOOKUP_RESOLVE_MAX),
  })
}
