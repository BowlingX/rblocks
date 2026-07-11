import type { ExternalFieldDescriptor } from '#schema'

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

type BatchEntry = [
  string,
  { descriptor: ExternalFieldDescriptor; items: FetchItem[] },
]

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
    for (const [, batch] of batchEntries) {
      for (const item of batch.items) {
        const fieldPath = pathKey(item.path)
        const existing = data.get(item.nodeId)?.[fieldPath]
        yield {
          nodeId: item.nodeId,
          fieldPath,
          entry: loadingEntry(batch.descriptor, existing, item.input),
        }
      }
    }
  }

  function seedGenerations(batchEntries: BatchEntry[]) {
    const itemGenerations = new Map<string, number>()
    for (const [, batch] of batchEntries) {
      for (const item of batch.items) {
        const fp = pathKey(item.path)
        const gen = nextFieldGeneration(item.nodeId, fp)
        itemGenerations.set(makeFieldKey(item.nodeId, fp), gen)
      }
    }
    return itemGenerations
  }

  async function* resolveItems(batches: Batches): AsyncGenerator<FieldUpdate> {
    const batchEntries = [...batches.entries()]
    if (batchEntries.length === 0) return

    yield* yieldLoadingEntries(batchEntries)

    const itemGenerations = seedGenerations(batchEntries)

    function isStale(nodeId: string, fp: string) {
      const key = makeFieldKey(nodeId, fp)
      return fieldGenerations.get(key) !== itemGenerations.get(key)
    }

    function* yieldForItems(
      batch: { items: FetchItem[] },
      build: (item: FetchItem, index: number) => ExternalFieldEntry,
    ): Generator<FieldUpdate> {
      for (let i = 0; i < batch.items.length; i++) {
        const item = batch.items[i]
        if (!item) continue
        const fp = pathKey(item.path)
        if (isStale(item.nodeId, fp)) continue
        yield { nodeId: item.nodeId, fieldPath: fp, entry: build(item, i) }
      }
    }

    let responses: ResolveResponse[]
    try {
      responses = await resolve(
        batchEntries.map(([resolverKey, batch]) => ({
          resolver: resolverKey,
          inputs: batch.items.map((i) =>
            wrapResolverInput(batch.descriptor, i.input),
          ),
        })),
      )
    } catch (error) {
      for (const [, batch] of batchEntries) {
        yield* yieldForItems(batch, (item) =>
          makeEntry('error', undefined, error, item.input),
        )
      }
      return
    }

    for (let idx = 0; idx < batchEntries.length; idx++) {
      const entry = batchEntries[idx]
      if (!entry) continue
      const [, batch] = entry
      yield* yieldForItems(
        batch,
        entryBuilderFor(responses[idx], batch.descriptor.select),
      )
    }
  }

  return { resolveItems }
}
