import type { ExternalFieldDescriptor, ExternalRefetchMode } from '#schema'

import { allDocsOf } from '#cms/document/create-page-document.js'

import type { PageDocument, SchemaRegistry } from '../../document.js'

import { expandWildcardPaths, pathKey } from '../../wildcard-paths.js'
import { getInputAtPath, isDescriptorInScope } from '../scope.js'
import {
  DEFAULT_OBSERVE_DEBOUNCE_MS,
  type ExternalDataStoreConfig,
  type ExternalFieldEntry,
  type FieldUpdate,
  type Listener,
  type NodeDataMap,
  type NodeExternalData,
} from '../types.js'
import { createBatchCollector } from './batches.js'
import { createLoadingEntryBuilder } from './entry-builders.js'
import { createFetchScheduler } from './fetch-scheduler.js'
import {
  createNodeFieldIndex,
  type NodeFieldIndex,
} from './node-field-index.js'
import { createValuesObservation } from './observation.js'
import { createResolvePipeline } from './resolve-pipeline.js'
import { createStaleTracker } from './stale-fields.js'

function needsFetch(
  externalFields: ExternalFieldDescriptor[],
  props: Record<string, unknown>,
  nodeData: NodeExternalData | undefined,
) {
  const hasAlways = externalFields.some(
    (d) => d.refetch === 'always' && isDescriptorInScope(props, d),
  )
  const hasUnfetched = externalFields.some((d) => {
    if (!isDescriptorInScope(props, d)) return false
    const paths = expandWildcardPaths(props, d.path)
    return paths.some((p) => !nodeData?.[pathKey(p)])
  })
  return hasAlways || hasUnfetched
}

function partitionByRefetchMode(nodeIds: Set<string>, index: NodeFieldIndex) {
  const initialNodes: string[] = []
  const alwaysNodes: string[] = []

  for (const nodeId of nodeIds) {
    const ext = index.getNodeExternalFields(nodeId)
    if (!ext) continue

    const hasAlways = ext.fields.some((d) => d.refetch === 'always')
    const hasInitial = ext.fields.some((d) => d.refetch === 'initial')

    if (hasInitial) initialNodes.push(nodeId)
    if (hasAlways) alwaysNodes.push(nodeId)
  }

  return { initialNodes, alwaysNodes }
}

export function createExternalDataStore<TRegistry extends SchemaRegistry>(
  config: ExternalDataStoreConfig<TRegistry>,
) {
  const { resolve, previews } = config
  const doc = config.doc as unknown as PageDocument<SchemaRegistry>

  const data: NodeDataMap = new Map()
  const listeners = new Map<string | null, Set<Listener>>()
  let disposed = false

  const index = createNodeFieldIndex(doc)
  const loadingEntry = createLoadingEntryBuilder(previews)
  const staleTracker = createStaleTracker({ data, index })
  const collector = createBatchCollector({ data, index, loadingEntry })
  const pipeline = createResolvePipeline({ data, resolve, loadingEntry })

  function notify(nodeId: string) {
    const nodeListeners = listeners.get(nodeId)
    if (nodeListeners) {
      for (const fn of nodeListeners) fn()
    }
    const globalListeners = listeners.get(null)
    if (globalListeners) {
      for (const fn of globalListeners) fn()
    }
  }

  function applyUpdate({ nodeId, fieldPath, entry }: FieldUpdate) {
    const existing = data.get(nodeId)
    data.set(nodeId, { ...existing, [fieldPath]: entry })
    staleTracker.update(nodeId)
    notify(nodeId)
  }

  async function processUpdates(updates: AsyncGenerator<FieldUpdate>) {
    for await (const update of updates) {
      if (disposed) return
      applyUpdate(update)
    }
  }

  function fetchNodesByMode(nodes: string[], mode: ExternalRefetchMode) {
    if (nodes.length === 0) return
    const batches = collector.collectItemsByMode(nodes, mode)
    if (batches.size > 0) processUpdates(pipeline.resolveItems(batches))
  }

  function flushNodes(nodeIds: Set<string>) {
    if (disposed || nodeIds.size === 0) return
    const { initialNodes, alwaysNodes } = partitionByRefetchMode(nodeIds, index)
    fetchNodesByMode(initialNodes, 'initial')
    fetchNodesByMode(alwaysNodes, 'always')
  }

  const scheduler = createFetchScheduler(flushNodes)

  function allNodeIds() {
    const ids: string[] = []
    for (const d of allDocsOf(doc)) {
      for (const id of d.getAllNodeIds()) ids.push(id)
    }
    return ids
  }

  function onNodeValueEvent(nodeId: string) {
    const ext = index.getNodeExternalFields(nodeId)
    if (!ext) return

    const droppedOrphans = staleTracker.dropOutOfScopeEntries(nodeId)
    if (staleTracker.update(nodeId) || droppedOrphans) {
      notify(nodeId)
    }

    if (needsFetch(ext.fields, ext.props, data.get(nodeId))) {
      scheduler.schedule(nodeId)
    }
  }

  const observation = createValuesObservation({
    rootDoc: doc,
    index,
    isDisposed: () => disposed,
    onNodeEvent: onNodeValueEvent,
    scheduleFetch: scheduler.schedule,
  })

  function stopObserving() {
    observation.stop()
    scheduler.reset()
    staleTracker.clear()
  }

  return {
    previews,

    getNodeExternalData(nodeId: string): NodeExternalData | undefined {
      return data.get(nodeId)
    },

    getFieldData(
      nodeId: string,
      fieldPath: string,
    ): ExternalFieldEntry | undefined {
      return data.get(nodeId)?.[fieldPath]
    },

    getStaleFields(nodeId: string): string[] {
      return staleTracker.get(nodeId)
    },

    isFieldStale(nodeId: string, fieldPath: string): boolean {
      return staleTracker.isFieldStale(nodeId, fieldPath)
    },

    subscribe(nodeId: string | null, listener: Listener): () => void {
      let set = listeners.get(nodeId)
      if (!set) {
        set = new Set()
        listeners.set(nodeId, set)
      }
      set.add(listener)
      return () => {
        set.delete(listener)
        if (set.size === 0) listeners.delete(nodeId)
      }
    },

    fetchAll(nodeIds?: Iterable<string>) {
      if (disposed) return
      const batches = collector.collectItems(nodeIds ?? allNodeIds(), false)
      if (batches.size > 0) {
        collector.markBatchesLoading(batches)
        processUpdates(pipeline.resolveItems(batches))
      }
    },

    refreshNode(nodeId: string) {
      if (disposed) return
      const batches = collector.collectItems([nodeId], true)
      processUpdates(pipeline.resolveItems(batches))
    },

    /**
     * Re-resolves one resolver's fields for a record that changed while the
     * stored input did not, narrowed by `matches` to the placements using it.
     */
    refreshResolver(resolver: string, matches?: (input: unknown) => boolean) {
      if (disposed) return
      const batch = collector
        .collectItems(allNodeIds(), true, resolver)
        .get(resolver)
      if (!batch) return
      const items = matches
        ? batch.items.filter((item) => matches(item.input))
        : batch.items
      if (items.length === 0) return
      processUpdates(
        pipeline.resolveItems(new Map([[resolver, { ...batch, items }]])),
      )
    },

    async refreshField(
      nodeId: string,
      fieldPath: string,
      inputOverride?: unknown,
    ): Promise<unknown> {
      if (disposed) return undefined

      const found = index.findFieldDescriptor(nodeId, fieldPath)
      if (!found) return undefined
      const { ext, path, descriptor } = found

      const input =
        inputOverride ?? getInputAtPath(ext.props, path, descriptor.inputSchema)
      if (input == null) return undefined

      const batches = new Map([
        [descriptor.resolver, { descriptor, items: [{ nodeId, path, input }] }],
      ])
      await processUpdates(pipeline.resolveItems(batches))
      return data.get(nodeId)?.[fieldPath]?.data
    },

    observe(options?: { debounceMs?: number }) {
      if (disposed) return () => {}

      stopObserving()
      scheduler.setDebounce(
        options?.debounceMs ?? config.debounceMs ?? DEFAULT_OBSERVE_DEBOUNCE_MS,
      )
      observation.start()

      return stopObserving
    },

    dispose() {
      disposed = true
      stopObserving()
      data.clear()
      listeners.clear()
      index.invalidateDocCache()
      observation.clearKnownMaps()
    },
  }
}

export type ExternalDataStore<
  TRegistry extends SchemaRegistry = SchemaRegistry,
> = ReturnType<typeof createExternalDataStore<TRegistry>>
