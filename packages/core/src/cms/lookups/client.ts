import { chunk } from 'es-toolkit'

import type { LookupMode, LookupOption } from '#schema'

import {
  lookupValueKey,
  matchLookupOptions,
  pickLookupOptions,
} from '#schema/lookup-options.js'
import { LRUMap } from '#utils/lru-map.js'

import type { LookupHandle, LookupTransport } from './types.js'

import { LOOKUP_RESOLVE_MAX } from './types.js'

const LABEL_CACHE_SIZE = 500

const unaborted = new AbortController().signal

function searchHandle(name: string, transport: LookupTransport): LookupHandle {
  const cache = new LRUMap<string, LookupOption>(LABEL_CACHE_SIZE)
  const pending = new Map<string, Promise<void>>()
  const remember = (options: readonly LookupOption[]) => {
    for (const option of options)
      cache.set(lookupValueKey(option.value), option)
    return options
  }
  const request = (part: [string, unknown][]) => {
    const sent = transport(
      { op: 'resolve', lookup: name, values: part.map(([, value]) => value) },
      unaborted,
    )
      .then((response) => void remember(response.options))
      .finally(() => {
        for (const [key] of part) pending.delete(key)
      })
    for (const [key] of part) pending.set(key, sent)
  }
  const load = (values: unknown[]) => {
    const fresh = new Map<string, unknown>()
    for (const value of values) {
      const key = lookupValueKey(value)
      if (!cache.has(key) && !pending.has(key)) fresh.set(key, value)
    }
    for (const part of chunk([...fresh], LOOKUP_RESOLVE_MAX)) request(part)
    return Promise.all(
      values.map((value) => pending.get(lookupValueKey(value))),
    )
  }
  return {
    mode: 'search',
    search: async (query, signal, limit) =>
      remember(
        (await transport({ op: 'search', lookup: name, query, limit }, signal))
          .options,
      ),
    resolve: async (values) => {
      await load(values)
      return values.flatMap((value) => cache.get(lookupValueKey(value)) ?? [])
    },
  }
}

function listHandle(
  name: string,
  mode: LookupMode,
  transport: LookupTransport,
): LookupHandle {
  let loading: Promise<LookupOption[]> | undefined
  const load = () =>
    (loading ??= transport(
      { op: 'search', lookup: name, query: '' },
      unaborted,
    ).then(
      (response) => response.options,
      (error: unknown) => {
        loading = undefined
        throw error
      },
    ))
  return {
    mode,
    search: async (query) => matchLookupOptions(await load(), query, mode),
    resolve: async (values) => pickLookupOptions(await load(), values),
  }
}

/**
 * Lookup handles sharing one cache per lookup: search results label later
 * resolves, concurrent resolves share requests, and list or tree lookups load
 * their options once and filter locally.
 */
export function createLookupClient(transport: LookupTransport) {
  const handles = new Map<string, LookupHandle>()
  return {
    handle(name: string, mode: LookupMode) {
      const existing = handles.get(name)
      if (existing) return existing
      const created =
        mode === 'search'
          ? searchHandle(name, transport)
          : listHandle(name, mode, transport)
      handles.set(name, created)
      return created
    },
  }
}

export type LookupClient = ReturnType<typeof createLookupClient>
