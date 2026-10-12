import type { ExternalFieldDescriptor } from '#schema'

import { resolveErrorOf } from '#schema/resolvers.js'

import type {
  ExternalFieldEntry,
  ExternalPreview,
  FetchItem,
  ResolveResponse,
} from '../types.js'

import { inputCacheKey, makeEntry, toPlainInput } from '../entry.js'

function resolvedEntry(
  responseData: unknown[],
  item: FetchItem,
  index: number,
): ExternalFieldEntry {
  const { select } = item.descriptor
  const failed = resolveErrorOf(responseData[index])
  if (failed !== undefined) {
    return makeEntry('error', undefined, failed, item.input)
  }
  try {
    return makeEntry(
      'resolved',
      select ? select(responseData[index], item.input) : responseData[index],
      undefined,
      item.input,
    )
  } catch (error) {
    return makeEntry('error', undefined, error, item.input)
  }
}

export function entryBuilderFor(
  response: ResolveResponse | undefined,
): (item: FetchItem, index: number) => ExternalFieldEntry {
  if (response?.error !== undefined) {
    const { error } = response
    return (item) => makeEntry('error', undefined, error, item.input)
  }
  const responseData = response?.data
  if (!responseData) {
    return (item) =>
      makeEntry(
        'error',
        undefined,
        'Resolver returned an empty response',
        item.input,
      )
  }
  return (item, index) => resolvedEntry(responseData, item, index)
}

export type LoadingEntryBuilder = (
  descriptor: ExternalFieldDescriptor,
  existing: ExternalFieldEntry | undefined,
  input: unknown,
) => ExternalFieldEntry

function previewData(
  preview: ExternalPreview,
  descriptor: ExternalFieldDescriptor,
  existing: ExternalFieldEntry | undefined,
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
  return function loadingEntry(descriptor, existing, input) {
    if (
      existing?.data !== undefined &&
      existing.inputKey === inputCacheKey(input)
    ) {
      return makeEntry('loading', existing.data, undefined, input)
    }
    const preview = previews?.[descriptor.resolver]
    const preliminary = preview
      ? previewData(preview, descriptor, existing, input)
      : existing?.data
    return makeEntry('loading', preliminary, undefined, input)
  }
}
