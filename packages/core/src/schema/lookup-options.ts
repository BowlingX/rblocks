import { isPlainObject } from 'es-toolkit'

import { ITEM_ID_KEY } from '#yjs/proxy/types.js'

import type { LookupMode, LookupOption } from './lookups.js'

/** Most options a list or tree lookup may return; larger catalogs belong in search mode. */
export const LOOKUP_LIST_MAX = 1000

function sortedEntries(value: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== ITEM_ID_KEY)
      .toSorted(([a], [b]) => a.localeCompare(b)),
  )
}

/** Stable identity of a lookup value: object keys are order independent and the Yjs item id is ignored. */
export function lookupValueKey(value: unknown) {
  return JSON.stringify(value, (_key, current: unknown) =>
    isPlainObject(current) ? sortedEntries(current) : current,
  )
}

function matchesQuery(option: LookupOption, query: string) {
  return [option.label, option.description ?? ''].some((text) =>
    text.toLocaleLowerCase().includes(query),
  )
}

function withAncestors<V>(
  options: readonly LookupOption<V>[],
  matched: readonly LookupOption<V>[],
) {
  const byKey = new Map(options.map((o) => [lookupValueKey(o.value), o]))
  const keep = new Set<string>()
  for (const option of matched) {
    let current: LookupOption<V> | undefined = option
    while (current && !keep.has(lookupValueKey(current.value))) {
      keep.add(lookupValueKey(current.value))
      current =
        current.parent === undefined
          ? undefined
          : byKey.get(lookupValueKey(current.parent))
    }
  }
  return options.filter((o) => keep.has(lookupValueKey(o.value)))
}

/** Options whose label or description contains `query`; a tree keeps each match's ancestors. */
export function matchLookupOptions<V>(
  options: readonly LookupOption<V>[],
  query: string,
  mode: LookupMode,
) {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return options
  const matched = options.filter((o) => matchesQuery(o, needle))
  return mode === 'tree' ? withAncestors(options, matched) : matched
}

export function pickLookupOptions<V>(
  options: readonly LookupOption<V>[],
  values: readonly V[],
) {
  const wanted = new Set(values.map((v) => lookupValueKey(v)))
  return options.filter((o) => wanted.has(lookupValueKey(o.value)))
}

function assertTree(name: string, options: readonly LookupOption[]) {
  const parents = new Map(
    options.map((o) => [
      lookupValueKey(o.value),
      o.parent === undefined ? undefined : lookupValueKey(o.parent),
    ]),
  )
  for (const [key, parent] of parents) {
    if (parent !== undefined && !parents.has(parent)) {
      throw new Error(
        `Lookup "${name}": option ${key} has unknown parent ${parent}.`,
      )
    }
    const seen = new Set<string>()
    for (let at: string | undefined = key; at; at = parents.get(at)) {
      if (seen.has(at)) {
        throw new Error(`Lookup "${name}": parent cycle through ${at}.`)
      }
      seen.add(at)
    }
  }
}

export function assertLookupList(
  name: string,
  mode: LookupMode,
  options: readonly LookupOption[],
) {
  if (options.length > LOOKUP_LIST_MAX) {
    throw new Error(
      `Lookup "${name}" listed ${options.length} options; ${mode} mode allows ${LOOKUP_LIST_MAX}, use search mode for larger catalogs.`,
    )
  }
  if (mode === 'tree') assertTree(name, options)
}
