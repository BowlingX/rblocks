import type { ExternalFieldDescriptor } from '#schema'

import type { Batches, ExternalFieldEntry, FetchItem } from './types.js'

export function inputCacheKey(input: unknown): string {
  return JSON.stringify(input)
}

export function makeFieldKey(nodeId: string, fieldPath: string): string {
  return `${nodeId}:${fieldPath}`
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
