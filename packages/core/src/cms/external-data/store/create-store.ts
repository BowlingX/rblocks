import type { PageDocument, SchemaRegistry } from '#cms/document.js'
import type { ExternalFieldDescriptor, ExternalRefetchMode } from '#schema'

import { allDocsOf } from '#cms/document/create-page-document.js'
import { addToSetMap, removeFromSetMap } from '#utils/set-map.js'

import { ownEntry, resolveOne, toPlainInput } from '../entry.js'
import { getInputAtPath, scopedFieldPaths } from '../scope.js'
import {
  type Batches,
  DEFAULT_OBSERVE_DEBOUNCE_MS,
  type ExternalDataStoreConfig,
  type ExternalFieldEntry,
  type ExternalPreview,
  type Listener,
  type NodeDataMap,
  type NodeExternalData,
  type ResolveAction,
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
  for (const { descriptor, fieldPath } of scopedFieldPaths(
    props,
    externalFields,
  )) {
    if (descriptor.refetch === 'always' || !nodeData?.[fieldPath]) return true
  }
  return false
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

function createStoreContext(
  doc: PageDocument<SchemaRegistry>,
  resolve: ResolveAction,
  previews: Record<string, ExternalPreview> | undefined,
) {
  const data: NodeDataMap = new Map()
  const index = createNodeFieldIndex(doc)
  const loadingEntry = createLoadingEntryBuilder(previews)
  return {
    doc,
    data,
    index,
    staleTracker: createStaleTracker({ data, index }),
    collector: createBatchCollector({ data, index, loadingEntry }),
    pipeline: createResolvePipeline({ data, resolve, loadingEntry }),
    listeners: new Map<string | null, Set<Listener>>(),
    disposed: false,
  }
}

type StoreContext = ReturnType<typeof createStoreContext>

function notify({ listeners }: StoreContext, nodeId: string) {
  const nodeListeners = listeners.get(nodeId)
  if (nodeListeners) for (const fn of nodeListeners) fn()
  const globalListeners = listeners.get(null)
  if (globalListeners) for (const fn of globalListeners) fn()
}

async function resolveBatches(
  ctx: StoreContext,
  batches: Batches,
  refresh?: boolean,
) {
  const updates = ctx.pipeline.resolveItems(batches, refresh)
  for await (const { nodeId, fieldPath, entry } of updates) {
    if (ctx.disposed) return
    const found = ctx.index.findFieldDescriptor(nodeId, fieldPath)
    if (!found || !ownEntry(entry, found.descriptor)) continue
    ctx.data.set(nodeId, { ...ctx.data.get(nodeId), [fieldPath]: entry })
    ctx.staleTracker.update(nodeId)
    notify(ctx, nodeId)
  }
}

function allNodeIds(doc: PageDocument<SchemaRegistry>) {
  return allDocsOf(doc).flatMap((d) => Array.from(d.getAllNodeIds()))
}

function fetchNodesByMode(
  ctx: StoreContext,
  nodes: string[],
  mode: ExternalRefetchMode,
) {
  if (nodes.length === 0) return
  const batches = ctx.collector.collectItemsByMode(nodes, mode)
  if (batches.size > 0) resolveBatches(ctx, batches)
}

function flushNodes(ctx: StoreContext, nodeIds: Set<string>) {
  if (ctx.disposed || nodeIds.size === 0) return
  const { initialNodes, alwaysNodes } = partitionByRefetchMode(
    nodeIds,
    ctx.index,
  )
  fetchNodesByMode(ctx, initialNodes, 'initial')
  fetchNodesByMode(ctx, alwaysNodes, 'always')
}

function storeReads({ data, staleTracker, listeners }: StoreContext) {
  return {
    getNodeExternalData(nodeId: string): NodeExternalData | undefined {
      return data.get(nodeId)
    },

    getFieldData(
      nodeId: string,
      fieldPath: string,
    ): ExternalFieldEntry | undefined {
      return data.get(nodeId)?.[fieldPath]
    },

    getStaleFields(nodeId: string): readonly string[] {
      return staleTracker.get(nodeId)
    },

    isFieldStale(nodeId: string, fieldPath: string): boolean {
      return staleTracker.isFieldStale(nodeId, fieldPath)
    },

    subscribe(nodeId: string | null, listener: Listener): () => void {
      addToSetMap(listeners, nodeId, listener)
      return () => removeFromSetMap(listeners, nodeId, listener)
    },
  }
}

function nodeRefreshes(ctx: StoreContext) {
  const { doc, collector } = ctx
  return {
    fetchAll(nodeIds?: Iterable<string>) {
      if (ctx.disposed) return
      const batches = collector.collectItems(nodeIds ?? allNodeIds(doc), false)
      if (batches.size > 0) {
        collector.markBatchesLoading(batches)
        resolveBatches(ctx, batches)
      }
    },

    refreshNode(nodeId: string) {
      if (ctx.disposed) return
      resolveBatches(ctx, collector.collectItems([nodeId], true), true)
    },

    /**
     * Re-resolves one resolver's fields on the nodes referencing `key`, or on
     * every node without a key, for records that changed while the stored
     * input did not; `matches` narrows the fields.
     */
    refreshResolver(
      resolver: string,
      key?: string,
      matches?: (descriptor: ExternalFieldDescriptor) => boolean,
    ) {
      if (ctx.disposed) return
      const owners =
        key === undefined
          ? allNodeIds(doc)
          : allDocsOf(doc).flatMap((d) =>
              Array.from(d.references.owners(key) ?? []),
            )
      const batches = collector.collectItems(owners, true, resolver, matches)
      if (batches.size > 0) resolveBatches(ctx, batches)
    },
  }
}

function fieldRefreshes(ctx: StoreContext, resolve: ResolveAction) {
  const { data, index } = ctx
  return {
    /** Resolves the field at `fieldPath` with another input and returns its data, leaving the field's state as it is. */
    resolveField(nodeId: string, fieldPath: string, input: unknown) {
      const descriptor = index.findRefetchDescriptor(nodeId, fieldPath)
      if (!descriptor) {
        return Promise.reject(new Error(`No external field "${fieldPath}"`))
      }
      return resolveOne(resolve, descriptor, input)
    },

    async refreshField(
      nodeId: string,
      fieldPath: string,
      inputOverride?: unknown,
    ): Promise<unknown> {
      if (ctx.disposed) return undefined

      const found = index.findFieldDescriptor(nodeId, fieldPath)
      if (!found) return undefined
      const { ext, path, descriptor } = found

      const input =
        toPlainInput(inputOverride) ??
        getInputAtPath(ext.props, path, descriptor.inputSchema)
      if (input == null) return undefined

      const batches = new Map([
        [descriptor.resolver, [{ descriptor, nodeId, path, input }]],
      ])
      await resolveBatches(ctx, batches, true)
      return data.get(nodeId)?.[fieldPath]?.data
    },
  }
}

function onNodeValueEvent(
  ctx: StoreContext,
  nodeId: string,
  scheduleFetch: (nodeId: string) => void,
) {
  const ext = ctx.index.getNodeExternalFields(nodeId)
  if (!ext) return

  const droppedOrphans = ctx.staleTracker.dropOutOfScopeEntries(nodeId)
  if (ctx.staleTracker.update(nodeId) || droppedOrphans) notify(ctx, nodeId)

  if (needsFetch(ext.fields, ext.props, ctx.data.get(nodeId))) {
    scheduleFetch(nodeId)
  }
}

function storeLifecycle(ctx: StoreContext, debounceMs: number | undefined) {
  const scheduler = createFetchScheduler((nodeIds) => flushNodes(ctx, nodeIds))
  const observation = createValuesObservation({
    rootDoc: ctx.doc,
    index: ctx.index,
    isDisposed: () => ctx.disposed,
    onNodeEvent: (nodeId) => onNodeValueEvent(ctx, nodeId, scheduler.schedule),
    scheduleFetch: scheduler.schedule,
  })
  const observers = new Map<object, number>()
  const applyDebounce = () =>
    scheduler.setDebounce(Math.min(...observers.values()))

  function stopObserving() {
    observation.stop()
    scheduler.reset()
    ctx.staleTracker.clear()
  }

  return {
    /** Starts observing on the first call, at the shortest debounce any observer asks for; the release of the last caller stops it. */
    observe(options?: { debounceMs?: number }) {
      if (ctx.disposed) return () => {}

      const observer = {}
      observers.set(
        observer,
        options?.debounceMs ?? debounceMs ?? DEFAULT_OBSERVE_DEBOUNCE_MS,
      )
      applyDebounce()
      if (observers.size === 1) observation.start()

      return () => {
        if (!observers.delete(observer)) return
        if (observers.size === 0) stopObserving()
        else applyDebounce()
      }
    },

    dispose() {
      ctx.disposed = true
      observers.clear()
      stopObserving()
      ctx.data.clear()
      ctx.listeners.clear()
      ctx.index.invalidateDocCache()
      observation.clearKnownMaps()
    },
  }
}

export function createExternalDataStore<TRegistry extends SchemaRegistry>(
  config: ExternalDataStoreConfig<TRegistry>,
) {
  const { resolve, previews } = config
  const ctx = createStoreContext(
    config.doc as unknown as PageDocument<SchemaRegistry>,
    resolve,
    previews,
  )
  return {
    previews,
    ...storeReads(ctx),
    ...nodeRefreshes(ctx),
    ...fieldRefreshes(ctx, resolve),
    ...storeLifecycle(ctx, config.debounceMs),
  }
}

export type ExternalDataStore<
  TRegistry extends SchemaRegistry = SchemaRegistry,
> = ReturnType<typeof createExternalDataStore<TRegistry>>
