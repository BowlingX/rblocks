import type { ExternalFieldDescriptor } from '#schema'

import { resolveErrorOf } from '#schema/resolvers.js'

import type {
  ExternalPreview,
  FetchItem,
  ResolveResponse,
  StoredFieldEntry,
} from '../types.js'

import { errorEntry, inputCacheKey, makeEntry, toPlainInput } from '../entry.js'

function resolvedEntry(
  responseData: unknown[],
  item: FetchItem,
  index: number,
) {
  const { select } = item.descriptor
  const failed = resolveErrorOf(responseData[index])
  if (failed !== undefined) {
    return errorEntry(item, failed)
  }
  try {
    return makeEntry(
      item,
      'resolved',
      select ? select(responseData[index], item.input) : responseData[index],
    )
  } catch (error) {
    return errorEntry(item, error)
  }
}

export function entryBuilderFor(
  response: ResolveResponse | undefined,
): (item: FetchItem, index: number) => StoredFieldEntry {
  if (response?.error !== undefined) {
    const { error } = response
    return (item) => errorEntry(item, error)
  }
  const responseData = response?.data
  if (!responseData) {
    return (item) => errorEntry(item, 'Resolver returned an empty response')
  }
  return (item, index) => resolvedEntry(responseData, item, index)
}

export type LoadingEntryBuilder = (
  item: Pick<FetchItem, 'descriptor' | 'input'>,
  existing: StoredFieldEntry | undefined,
) => StoredFieldEntry

function previewData(
  preview: ExternalPreview,
  descriptor: ExternalFieldDescriptor,
  existing: StoredFieldEntry | undefined,
  input: unknown,
): unknown {
  try {
    const raw = preview(toPlainInput(input), descriptor.resolverConfig)
    const selected = descriptor.select ? descriptor.select(raw, input) : raw
    return selected ?? existing?.data
  } catch {
    return existing?.data
  }
}

export function createLoadingEntryBuilder(
  previews: Record<string, ExternalPreview> | undefined,
): LoadingEntryBuilder {
  return function loadingEntry(item, existing) {
    const { descriptor, input } = item
    if (
      existing?.data !== undefined &&
      existing.inputKey === inputCacheKey(input)
    ) {
      return makeEntry(item, 'loading', existing.data)
    }
    const preview = previews?.[descriptor.resolver]
    const preliminary = preview
      ? previewData(preview, descriptor, existing, input)
      : existing?.data
    return makeEntry(item, 'loading', preliminary)
  }
}
