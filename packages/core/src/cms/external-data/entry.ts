import type { ExternalFieldDescriptor } from '#schema'

import { resolveErrorOf } from '#schema/resolvers.js'

import type {
  Batches,
  FetchItem,
  ResolveAction,
  StoredFieldEntry,
} from './types.js'

export function inputCacheKey(input: unknown) {
  return JSON.stringify(input)
}

// Converts Yjs proxies to JSON to be able to cross the RSC boundary
export function toPlainInput(input: unknown): unknown {
  if (input == null || typeof input !== 'object') return input
  const maybe = input as { toJSON?: () => unknown }
  if (typeof maybe.toJSON === 'function') return maybe.toJSON()
  if (Array.isArray(input)) return input.map((item) => toPlainInput(item))
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, toPlainInput(value)]),
  )
}

/** The data a resolver returned for input `index`; throws the response's or that input's error. */
export function responseDataAt(
  response: { data?: unknown[]; error?: string } | undefined,
  index: number,
) {
  const data = response?.data?.[index]
  const error = response?.error ?? resolveErrorOf(data)
  if (error !== undefined) throw new Error(error)
  return data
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

type EntrySource = Pick<FetchItem, 'descriptor' | 'input'>

/** Resolves one input through `descriptor`'s resolver and applies its `select`. */
export async function resolveOne(
  resolve: ResolveAction,
  descriptor: ExternalFieldDescriptor,
  input: unknown,
) {
  const responses = await resolve([
    {
      resolver: descriptor.resolver,
      inputs: [wrapResolverInput(descriptor, input)],
    },
  ])
  const data = responseDataAt(responses[0], 0)
  return descriptor.select ? descriptor.select(data, input) : data
}

export function makeEntry(
  { descriptor, input }: EntrySource,
  status: StoredFieldEntry['status'],
  data: unknown,
  error?: unknown,
): StoredFieldEntry {
  return {
    status,
    data,
    error,
    input,
    inputKey: inputCacheKey(input),
    descriptor,
  }
}

export const errorEntry = (item: EntrySource, error: unknown) =>
  makeEntry(item, 'error', undefined, error)

export function appendBatchItem(batches: Batches, item: FetchItem) {
  const { resolver } = item.descriptor
  let items = batches.get(resolver)
  if (!items) {
    items = []
    batches.set(resolver, items)
  }
  items.push(item)
}
