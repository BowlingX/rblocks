import type { ExternalFieldDescriptor } from '#schema'

import type { Batches, ExternalFieldEntry, FetchItem } from './types.js'

export function inputCacheKey(input: unknown): string {
  return JSON.stringify(input)
}

// Yjs proxies must not cross a resolver boundary (server actions reject
// non-plain objects); their deep `toJSON()` plainifies them, already-plain
// inputs have none and pass through.
export function toPlainInput(input: unknown): unknown {
  if (input == null || typeof input !== 'object') return input
  const maybe = input as { toJSON?: () => unknown }
  return typeof maybe.toJSON === 'function' ? maybe.toJSON() : input
}

export function makeFieldKey(nodeId: string, fieldPath: string): string {
  return `${nodeId}:${fieldPath}`
}

// Every input handed to a `ResolveAction` must go through this wrap.
export function wrapResolverInput(
  descriptor: Pick<ExternalFieldDescriptor, 'resolverConfig'>,
  input: unknown,
): unknown {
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
): ExternalFieldEntry {
  return { status, data, error, input, inputKey: inputCacheKey(input) }
}

export function appendBatchItem(
  batches: Batches,
  descriptor: ExternalFieldDescriptor,
  item: FetchItem,
) {
  let batch = batches.get(descriptor.resolver)
  if (!batch) {
    batch = { descriptor, items: [] }
    batches.set(descriptor.resolver, batch)
  }
  batch.items.push(item)
}
