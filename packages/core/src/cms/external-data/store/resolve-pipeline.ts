import { LRUMap } from '#utils/lru-map.js'

import type {
  Batches,
  ExternalFieldEntry,
  FetchItem,
  FieldUpdate,
  NodeDataMap,
  ResolveAction,
  ResolveResponse,
} from '../types.js'

import { pathKey } from '../../wildcard-paths.js'
import { makeEntry, makeFieldKey, wrapResolverInput } from '../entry.js'
import { entryBuilderFor, type LoadingEntryBuilder } from './entry-builders.js'

type BatchEntry = [string, FetchItem[]]

export function createResolvePipeline(deps: {
  data: NodeDataMap
  resolve: ResolveAction
  loadingEntry: LoadingEntryBuilder
}) {
  const { data, resolve, loadingEntry } = deps
  const fieldGenerations = new LRUMap<string, number>(2000)

  function nextFieldGeneration(nodeId: string, fieldPath: string) {
    const key = makeFieldKey(nodeId, fieldPath)
    const gen = (fieldGenerations.get(key) ?? 0) + 1
    fieldGenerations.set(key, gen)
    return gen
  }

  function* yieldLoadingEntries(
    batchEntries: BatchEntry[],
  ): Generator<FieldUpdate> {
    for (const [, items] of batchEntries) {
      for (const item of items) {
        const fieldPath = pathKey(item.path)
        const existing = data.get(item.nodeId)?.[fieldPath]
        yield {
          nodeId: item.nodeId,
          fieldPath,
          entry: loadingEntry(item.descriptor, existing, item.input),
        }
      }
    }
  }

  function seedGenerations(batchEntries: BatchEntry[]) {
    const itemGenerations = new Map<string, number>()
    for (const [, items] of batchEntries) {
      for (const item of items) {
        const fp = pathKey(item.path)
        const gen = nextFieldGeneration(item.nodeId, fp)
        itemGenerations.set(makeFieldKey(item.nodeId, fp), gen)
      }
    }
    return itemGenerations
  }

  async function* resolveItems(
    batches: Batches,
    refresh?: boolean,
  ): AsyncGenerator<FieldUpdate> {
    const batchEntries = [...batches.entries()]
    if (batchEntries.length === 0) return

    yield* yieldLoadingEntries(batchEntries)

    const itemGenerations = seedGenerations(batchEntries)

    function isStale(nodeId: string, fp: string) {
      const key = makeFieldKey(nodeId, fp)
      return fieldGenerations.get(key) !== itemGenerations.get(key)
    }

    function* yieldForItems(
      items: FetchItem[],
      build: (item: FetchItem, index: number) => ExternalFieldEntry,
    ): Generator<FieldUpdate> {
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (!item) continue
        const fp = pathKey(item.path)
        if (isStale(item.nodeId, fp)) continue
        yield { nodeId: item.nodeId, fieldPath: fp, entry: build(item, i) }
      }
    }

    let responses: ResolveResponse[]
    try {
      responses = await resolve(
        batchEntries.map(([resolverKey, items]) => ({
          resolver: resolverKey,
          inputs: items.map((i) => wrapResolverInput(i.descriptor, i.input)),
          ...(refresh ? { refresh } : {}),
        })),
      )
    } catch (error) {
      for (const [, items] of batchEntries) {
        yield* yieldForItems(items, (item) =>
          makeEntry('error', undefined, error, item.input),
        )
      }
      return
    }

    for (let idx = 0; idx < batchEntries.length; idx++) {
      const entry = batchEntries[idx]
      if (!entry) continue
      const [, items] = entry
      yield* yieldForItems(items, entryBuilderFor(responses[idx]))
    }
  }

  return { resolveItems }
}
