import type { ExternalFieldDescriptor, ExternalRefetchMode } from '#schema'

import type { Batches, ExternalFieldEntry, NodeDataMap } from '../types.js'
import type { LoadingEntryBuilder } from './entry-builders.js'
import type { NodeFieldIndex } from './node-field-index.js'

import { pathKey } from '../../wildcard-paths.js'
import { appendBatchItem, inputCacheKey } from '../entry.js'
import { getInputAtPath } from '../scope.js'

type SkipPredicate = (
  existing: ExternalFieldEntry | undefined,
  input: unknown,
  descriptor: ExternalFieldDescriptor,
) => boolean

export function createBatchCollector(deps: {
  data: NodeDataMap
  index: NodeFieldIndex
  loadingEntry: LoadingEntryBuilder
}) {
  const { data, index, loadingEntry } = deps

  function collectBatches(
    nodeIds: Iterable<string>,
    shouldSkip: SkipPredicate,
    resolver?: string,
  ) {
    const batches: Batches = new Map()
    for (const nodeId of nodeIds) {
      for (const {
        descriptor,
        path,
        fieldPath,
        props,
      } of index.inScopeFieldPaths(nodeId)) {
        // Before the input walk, so narrowing to one resolver costs nothing.
        if (resolver !== undefined && descriptor.resolver !== resolver) continue
        const input = getInputAtPath(props, path, descriptor.inputSchema)
        if (input == null) continue
        const existing = data.get(nodeId)?.[fieldPath]
        if (shouldSkip(existing, input, descriptor)) continue
        appendBatchItem(batches, descriptor, { nodeId, path, input })
      }
    }
    return batches
  }

  function collectItems(
    nodeIds: Iterable<string>,
    skipEqualCheck: boolean,
    resolver?: string,
  ) {
    return collectBatches(
      nodeIds,
      (existing, input) => {
        if (skipEqualCheck) return false
        if (existing?.status === 'loading') return true
        return (
          existing?.status === 'resolved' &&
          existing.inputKey === inputCacheKey(input)
        )
      },
      resolver,
    )
  }

  function collectItemsByMode(nodeIds: string[], mode: ExternalRefetchMode) {
    return collectBatches(nodeIds, (existing, input, descriptor) => {
      if (descriptor.refetch !== mode) return true
      if (mode === 'initial' && existing) return true
      return (
        mode === 'always' &&
        (existing?.status === 'resolved' || existing?.status === 'error') &&
        existing.inputKey === inputCacheKey(input)
      )
    })
  }

  function markBatchesLoading(batches: Batches) {
    for (const [, batch] of batches) {
      for (const item of batch.items) {
        const fp = pathKey(item.path)
        const existing = data.get(item.nodeId)
        data.set(item.nodeId, {
          ...existing,
          [fp]: loadingEntry(batch.descriptor, existing?.[fp], item.input),
        })
      }
    }
  }

  return { collectItems, collectItemsByMode, markBatchesLoading }
}

export type BatchCollector = ReturnType<typeof createBatchCollector>
