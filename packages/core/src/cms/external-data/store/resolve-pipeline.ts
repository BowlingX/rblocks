import { pathKey } from '#cms/wildcard-paths.js'
import { LRUMap } from '#utils/lru-map.js'

import type {
  Batches,
  FetchItem,
  FieldUpdate,
  NodeDataMap,
  ResolveAction,
} from '../types.js'

import { makeEntry, makeFieldKey, wrapResolverInput } from '../entry.js'
import { entryBuilderFor, type LoadingEntryBuilder } from './entry-builders.js'

type BatchEntry = [string, FetchItem[]]
type EntryBuilder = ReturnType<typeof entryBuilderFor>

function seedGenerations(
  fieldGenerations: LRUMap<string, number>,
  items: FetchItem[],
) {
  const itemGenerations = new Map<string, number>()
  for (const item of items) {
    const key = makeFieldKey(item.nodeId, pathKey(item.path))
    const gen = (fieldGenerations.get(key) ?? 0) + 1
    fieldGenerations.set(key, gen)
    itemGenerations.set(key, gen)
  }
  return (key: string) => fieldGenerations.get(key) === itemGenerations.get(key)
}

function* fieldUpdates(
  items: FetchItem[],
  build: EntryBuilder,
  isCurrent: (fieldKey: string) => boolean,
): Generator<FieldUpdate> {
  for (const [i, item] of items.entries()) {
    const fieldPath = pathKey(item.path)
    if (isCurrent(makeFieldKey(item.nodeId, fieldPath))) {
      yield { nodeId: item.nodeId, fieldPath, entry: build(item, i) }
    }
  }
}

async function requestEntryBuilders(
  resolve: ResolveAction,
  batchEntries: BatchEntry[],
  refresh?: boolean,
) {
  try {
    const responses = await resolve(
      batchEntries.map(([resolverKey, items]) => ({
        resolver: resolverKey,
        inputs: items.map((i) => wrapResolverInput(i.descriptor, i.input)),
        ...(refresh ? { refresh } : {}),
      })),
    )
    return (batchIndex: number) => entryBuilderFor(responses[batchIndex])
  } catch (error) {
    const failed: EntryBuilder = (item) =>
      makeEntry('error', undefined, error, item.input)
    return () => failed
  }
}

export function createResolvePipeline(deps: {
  data: NodeDataMap
  resolve: ResolveAction
  loadingEntry: LoadingEntryBuilder
}) {
  const { data, resolve, loadingEntry } = deps
  const fieldGenerations = new LRUMap<string, number>(2000)

  async function* resolveItems(
    batches: Batches,
    refresh?: boolean,
  ): AsyncGenerator<FieldUpdate> {
    const batchEntries = [...batches.entries()]
    if (batchEntries.length === 0) return

    const allItems = batchEntries.flatMap(([, items]) => items)
    for (const { nodeId, path, descriptor, input } of allItems) {
      const fieldPath = pathKey(path)
      const existing = data.get(nodeId)?.[fieldPath]
      const entry = loadingEntry(descriptor, existing, input)
      yield { nodeId, fieldPath, entry }
    }

    const isCurrent = seedGenerations(fieldGenerations, allItems)
    const builderAt = await requestEntryBuilders(resolve, batchEntries, refresh)
    for (const [batchIndex, [, items]] of batchEntries.entries()) {
      yield* fieldUpdates(items, builderAt(batchIndex), isCurrent)
    }
  }

  return { resolveItems }
}
