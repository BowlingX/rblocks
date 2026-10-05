import type { ExternalFieldDescriptor } from '#schema'

import type { Batches, ExternalFieldEntry, FetchItem } from './types.js'

export function inputCacheKey(input: unknown) {
  return JSON.stringify(input)
}

// Yjs proxies must not cross a resolver boundary (server actions reject
// non-plain objects), also when nested in a plain input; their `toJSON()`
// plainifies them.
export function toPlainInput(input: unknown): unknown {
  if (input == null || typeof input !== 'object') return input
  const maybe = input as { toJSON?: () => unknown }
  if (typeof maybe.toJSON === 'function') return maybe.toJSON()
  if (Array.isArray(input)) return input.map((item) => toPlainInput(item))
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, toPlainInput(value)]),
  )
}

export function makeFieldKey(nodeId: string, fieldPath: string) {
  return `${nodeId}:${fieldPath}`
}

// Every input handed to a `ResolveAction` must go through this wrap.
export function wrapResolverInput(
  descriptor: Pick<ExternalFieldDescriptor, 'resolverConfig'>,
  input: unknown,
) {
  const value = toPlainInput(input)
  return descriptor.resolverConfig == null
    ? value
    : { value, config: descriptor.resolverConfig }
}

export function makeEntry(
  status: ExternalFieldEntry['status'],
  data: unknown,
  error: unknown,
  input: unknown,
) {
  return { status, data, error, input, inputKey: inputCacheKey(input) }
}

export function appendBatchItem(batches: Batches, item: FetchItem) {
  const { resolver } = item.descriptor
  let items = batches.get(resolver)
  if (!items) {
    items = []
    batches.set(resolver, items)
  }
  items.push(item)
}
