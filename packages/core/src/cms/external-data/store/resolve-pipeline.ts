import { pathKey } from '#cms/wildcard-paths.js'

import type {
  Batches,
  FetchItem,
  FieldUpdate,
  NodeDataMap,
  ResolveAction,
} from '../types.js'

import { errorEntry, makeFieldKey, wrapResolverInput } from '../entry.js'
import { entryBuilderFor, type LoadingEntryBuilder } from './entry-builders.js'

type BatchEntry = [string, FetchItem[]]
type EntryBuilder = ReturnType<typeof entryBuilderFor>

function createRequestTokens() {
  const pending = new Map<string, object>()

  return function claim(items: FetchItem[]) {
    const token = {}
    for (const item of items) {
      pending.set(makeFieldKey(item.nodeId, pathKey(item.path)), token)
    }
    return (key: string) => pending.get(key) === token && pending.delete(key)
  }
}

function* fieldUpdates(
  items: FetchItem[],
  build: EntryBuilder,
  settle: (fieldKey: string) => boolean,
): Generator<FieldUpdate> {
  for (const [i, item] of items.entries()) {
    const fieldPath = pathKey(item.path)
    if (settle(makeFieldKey(item.nodeId, fieldPath))) {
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
    const failed: EntryBuilder = (item) => errorEntry(item, error)
    return () => failed
  }
}

export function createResolvePipeline(deps: {
  data: NodeDataMap
  resolve: ResolveAction
  loadingEntry: LoadingEntryBuilder
}) {
  const { data, resolve, loadingEntry } = deps
  const claimTokens = createRequestTokens()

  async function* resolveItems(
    batches: Batches,
    refresh?: boolean,
  ): AsyncGenerator<FieldUpdate> {
    const batchEntries = [...batches.entries()]
    if (batchEntries.length === 0) return

    const allItems = batchEntries.flatMap(([, items]) => items)
    for (const item of allItems) {
      const fieldPath = pathKey(item.path)
      const existing = data.get(item.nodeId)?.[fieldPath]
      yield {
        nodeId: item.nodeId,
        fieldPath,
        entry: loadingEntry(item, existing),
      }
    }

    const settle = claimTokens(allItems)
    const builderAt = await requestEntryBuilders(resolve, batchEntries, refresh)
    for (const [batchIndex, [, items]] of batchEntries.entries()) {
      yield* fieldUpdates(items, builderAt(batchIndex), settle)
    }
  }

  return { resolveItems }
}
