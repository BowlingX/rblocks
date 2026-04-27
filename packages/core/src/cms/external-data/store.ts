import type * as Y from 'yjs'

import {
  type ComponentSchemaInput,
  type ExternalFieldDescriptor,
  type ExternalRefetchMode,
} from '#schema'
import { LRUMap } from '#utils/lru-map.js'

import {
  NODE_TYPE_SLOT,
  type PageDocument,
  type SchemaRegistry,
} from '../document.js'
import {
  expandWildcardPaths,
  matchesWildcardPath,
  pathKey,
} from '../wildcard-paths.js'
import {
  appendBatchItem,
  inputCacheKey,
  makeEntry,
  makeFieldKey,
} from './entry.js'
import { getInputAtPath, isDescriptorInScope } from './scope.js'
import {
  type Batches,
  DEFAULT_OBSERVE_DEBOUNCE_MS,
  type ExternalDataStoreConfig,
  type ExternalFieldEntry,
  type FetchItem,
  type FieldUpdate,
  type Listener,
  type NodeDataMap,
  type NodeExternalData,
  type ResolveResponse,
} from './types.js'

export function createExternalDataStore<TRegistry extends SchemaRegistry>(
  config: ExternalDataStoreConfig<TRegistry>,
) {
  const { doc, resolve } = config

  const data: NodeDataMap = new Map()
  const listeners = new Map<string | null, Set<Listener>>()
  const fieldGenerations = new LRUMap<string, number>(2000)
  const staleFieldsCache = new Map<string, string[]>()
  const emptyStaleFields: string[] = []
  let disposed = false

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

  function getExternalFieldsForType(
    nodeType: string,
  ): ExternalFieldDescriptor[] | null {
    const schema = doc.registry[nodeType] as
      | (ComponentSchemaInput & { externalFields?: ExternalFieldDescriptor[] })
      | undefined
    return schema?.externalFields?.length ? schema.externalFields : null
  }

  const nodeDocCache = new Map<string, PageDocument<TRegistry>>()

  function invalidateNodeDocCache() {
    nodeDocCache.clear()
  }

  function docForNode(nodeId: string): PageDocument<TRegistry> | null {
    const cached = nodeDocCache.get(nodeId)
    if (cached && cached.getNodeType(nodeId)) return cached

    nodeDocCache.delete(nodeId)
    for (const d of doc.allDocs()) {
      if (d.getNodeType(nodeId)) {
        nodeDocCache.set(nodeId, d)
        return d
      }
    }
    return null
  }

  function getNodeExternalFields(nodeId: string): {
    fields: ExternalFieldDescriptor[]
    props: Record<string, unknown>
  } | null {
    const ownerDoc = docForNode(nodeId)
    if (!ownerDoc) return null

    const type = ownerDoc.getNodeType(nodeId)
    if (!type || type === NODE_TYPE_SLOT) return null

    const fields = getExternalFieldsForType(type)
    if (!fields) return null

    const node = ownerDoc.getNode(nodeId)
    if (!node?.props) return null

    return { fields, props: node.props as Record<string, unknown> }
  }

  function* inScopeFieldPaths(nodeId: string): Generator<{
    descriptor: ExternalFieldDescriptor
    path: string[]
    fieldPath: string
    props: Record<string, unknown>
  }> {
    const ext = getNodeExternalFields(nodeId)
    if (!ext) return
    const { fields, props } = ext
    for (const descriptor of fields) {
      if (!isDescriptorInScope(props, descriptor)) continue
      for (const path of expandWildcardPaths(props, descriptor.path)) {
        yield { descriptor, path, fieldPath: pathKey(path), props }
      }
    }
  }

  function computeStaleFields(nodeId: string): string[] {
    const ext = getNodeExternalFields(nodeId)
    if (!ext) return emptyStaleFields

    const nodeData = data.get(nodeId)
    const stale: string[] = []
    for (const { descriptor, path, fieldPath, props } of inScopeFieldPaths(
      nodeId,
    )) {
      if (descriptor.refetch === 'always') continue
      const entry = nodeData?.[fieldPath]
      if (entry?.status === 'loading') continue

      const liveInput = getInputAtPath(props, path, descriptor.inputSchema)
      if (liveInput == null) continue

      if (
        !entry ||
        (entry.status === 'resolved' &&
          inputCacheKey(liveInput) !== entry.inputKey)
      ) {
        stale.push(fieldPath)
      }
    }

    return stale.length > 0 ? stale : emptyStaleFields
  }

  function updateStaleFields(nodeId: string): boolean {
    const newStale = computeStaleFields(nodeId)
    const cached = staleFieldsCache.get(nodeId) ?? emptyStaleFields

    if (cached === newStale) return false
    if (
      cached.length === newStale.length &&
      cached.every((f, i) => f === newStale[i])
    )
      return false

    if (newStale === emptyStaleFields) {
      staleFieldsCache.delete(nodeId)
    } else {
      staleFieldsCache.set(nodeId, newStale)
    }
    return true
  }

  function applyUpdate({ nodeId, fieldPath, entry }: FieldUpdate) {
    const existing = data.get(nodeId)
    data.set(nodeId, { ...existing, [fieldPath]: entry })
    updateStaleFields(nodeId)
    notify(nodeId)
  }

  function dropOutOfScopeEntries(nodeId: string): boolean {
    const nodeData = data.get(nodeId)
    if (!nodeData) return false

    if (!getNodeExternalFields(nodeId)) {
      data.delete(nodeId)
      return true
    }

    const validPaths = new Set<string>()
    for (const { fieldPath } of inScopeFieldPaths(nodeId)) {
      validPaths.add(fieldPath)
    }

    let changed = false
    const next: NodeExternalData = {}
    for (const [path, entry] of Object.entries(nodeData)) {
      if (validPaths.has(path)) {
        next[path] = entry
      } else {
        changed = true
      }
    }
    if (!changed) return false
    if (Object.keys(next).length === 0) {
      data.delete(nodeId)
    } else {
      data.set(nodeId, next)
    }
    return true
  }

  function markBatchesLoading(batches: Batches) {
    for (const [, batch] of batches) {
      for (const item of batch.items) {
        const fp = pathKey(item.path)
        const existing = data.get(item.nodeId)
        data.set(item.nodeId, {
          ...existing,
          [fp]: makeEntry(
            'loading',
            existing?.[fp]?.data ?? undefined,
            undefined,
            item.input,
          ),
        })
      }
    }
  }

  function nextFieldGeneration(nodeId: string, fieldPath: string) {
    const key = makeFieldKey(nodeId, fieldPath)
    const gen = (fieldGenerations.get(key) ?? 0) + 1
    fieldGenerations.set(key, gen)
    return gen
  }

  type SkipPredicate = (
    existing: ExternalFieldEntry | undefined,
    input: unknown,
    descriptor: ExternalFieldDescriptor,
  ) => boolean

  function collectBatches(
    nodeIds: Iterable<string>,
    shouldSkip: SkipPredicate,
  ): Batches {
    const batches: Batches = new Map()
    for (const nodeId of nodeIds) {
      for (const { descriptor, path, fieldPath, props } of inScopeFieldPaths(
        nodeId,
      )) {
        const input = getInputAtPath(props, path, descriptor.inputSchema)
        if (input == null) continue
        const existing = data.get(nodeId)?.[fieldPath]
        if (shouldSkip(existing, input, descriptor)) continue
        appendBatchItem(batches, descriptor, { nodeId, path, input })
      }
    }
    return batches
  }

  function collectItems(nodeIds: Iterable<string>, skipEqualCheck: boolean) {
    return collectBatches(nodeIds, (existing, input) => {
      if (skipEqualCheck) return false
      if (existing?.status === 'loading') return true
      return (
        existing?.status === 'resolved' &&
        existing.inputKey === inputCacheKey(input)
      )
    })
  }

  function collectItemsByMode(nodeIds: string[], mode: ExternalRefetchMode) {
    return collectBatches(nodeIds, (existing, input, descriptor) => {
      if (descriptor.refetch !== mode) return true
      if (mode === 'initial' && existing) return true
      return (
        mode === 'always' &&
        existing?.status === 'resolved' &&
        existing.inputKey === inputCacheKey(input)
      )
    })
  }

  async function* resolveItems(batches: Batches): AsyncGenerator<FieldUpdate> {
    const batchEntries = [...batches.entries()]
    if (batchEntries.length === 0) return

    for (const [, batch] of batchEntries) {
      for (const item of batch.items) {
        const fieldPath = pathKey(item.path)
        const existing = data.get(item.nodeId)?.[fieldPath]
        yield {
          nodeId: item.nodeId,
          fieldPath,
          entry: makeEntry(
            'loading',
            existing?.data ?? undefined,
            undefined,
            item.input,
          ),
        }
      }
    }

    const itemGenerations = new Map<string, number>()
    for (const [, batch] of batchEntries) {
      for (const item of batch.items) {
        const fp = pathKey(item.path)
        const gen = nextFieldGeneration(item.nodeId, fp)
        itemGenerations.set(makeFieldKey(item.nodeId, fp), gen)
      }
    }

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
          inputs: batch.items.map((i) => i.input),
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
      const response = responses[idx]
      if (response?.error !== undefined) {
        yield* yieldForItems(batch, (item) =>
          makeEntry('error', undefined, response.error, item.input),
        )
      } else if (response?.data) {
        const responseData = response.data
        yield* yieldForItems(batch, (item, i) =>
          makeEntry('resolved', responseData[i], undefined, item.input),
        )
      } else {
        yield* yieldForItems(batch, (item) =>
          makeEntry(
            'error',
            undefined,
            'Resolver returned an empty response',
            item.input,
          ),
        )
      }
    }
  }

  async function processUpdates(updates: AsyncGenerator<FieldUpdate>) {
    for await (const update of updates) {
      if (disposed) return
      applyUpdate(update)
    }
  }

  let pendingNodeIds = new Set<string>()
  let flushTimer: ReturnType<typeof setTimeout> | null = null
  let observeDebounceMs = 0
  let observeCleanup: (() => void) | null = null

  function scheduleFetch(nodeId: string) {
    pendingNodeIds.add(nodeId)
    if (observeDebounceMs > 0 && flushTimer) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    if (!flushTimer) {
      flushTimer = setTimeout(flushPending, observeDebounceMs)
    }
  }

  function flushPending() {
    flushTimer = null
    if (disposed || pendingNodeIds.size === 0) return

    const nodeIds = pendingNodeIds
    pendingNodeIds = new Set()

    const initialNodes: string[] = []
    const alwaysNodes: string[] = []

    for (const nodeId of nodeIds) {
      const ext = getNodeExternalFields(nodeId)
      if (!ext) continue

      const hasAlways = ext.fields.some((d) => d.refetch === 'always')
      const hasInitial = ext.fields.some((d) => d.refetch === 'initial')

      if (hasInitial) initialNodes.push(nodeId)
      if (hasAlways) alwaysNodes.push(nodeId)
    }

    if (initialNodes.length > 0) {
      const batches = collectItemsByMode(initialNodes, 'initial')
      if (batches.size > 0) processUpdates(resolveItems(batches))
    }

    if (alwaysNodes.length > 0) {
      const batches = collectItemsByMode(alwaysNodes, 'always')
      if (batches.size > 0) processUpdates(resolveItems(batches))
    }
  }

  const knownValueMaps = new Set<object>()

  function onValuesChange(events: Y.YEvent<Y.AbstractType<unknown>>[]) {
    if (disposed) return

    for (const event of events) {
      if (knownValueMaps.has(event.target)) {
        for (const [nodeId, change] of event.changes.keys) {
          if (change.action !== 'add') continue
          if (getNodeExternalFields(nodeId)) scheduleFetch(nodeId)
        }
      } else {
        const path = event.path
        if (path.length === 0 || typeof path[0] !== 'string') continue
        const nodeId = path[0]

        const ext = getNodeExternalFields(nodeId)
        if (!ext) continue

        const droppedOrphans = dropOutOfScopeEntries(nodeId)
        if (updateStaleFields(nodeId) || droppedOrphans) {
          notify(nodeId)
        }

        const { fields: externalFields, props } = ext
        const nodeData = data.get(nodeId)
        const hasAlways = externalFields.some(
          (d) => d.refetch === 'always' && isDescriptorInScope(props, d),
        )
        const hasUnfetched = externalFields.some((d) => {
          if (!isDescriptorInScope(props, d)) return false
          const paths = expandWildcardPaths(props, d.path)
          return paths.some((p) => !nodeData?.[pathKey(p)])
        })
        if (hasAlways || hasUnfetched) {
          scheduleFetch(nodeId)
        }
      }
    }
  }

  function stopObserving() {
    if (observeCleanup) {
      observeCleanup()
      observeCleanup = null
    }
    if (flushTimer) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    pendingNodeIds.clear()
    staleFieldsCache.clear()
  }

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

    getStaleFields(nodeId: string): string[] {
      return staleFieldsCache.get(nodeId) ?? emptyStaleFields
    },

    isFieldStale(nodeId: string, fieldPath: string): boolean {
      const entry = data.get(nodeId)?.[fieldPath]
      if (!entry || entry.status !== 'resolved') return false

      const ext = getNodeExternalFields(nodeId)
      if (!ext) return false

      const path = fieldPath.split('.')
      const descriptor = ext.fields.find((d) =>
        matchesWildcardPath(path, d.path),
      )
      if (!descriptor) return false

      const liveInput = getInputAtPath(ext.props, path, descriptor.inputSchema)
      return liveInput != null
        ? inputCacheKey(liveInput) !== entry.inputKey
        : false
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
      let ids: Iterable<string>
      if (nodeIds) {
        ids = nodeIds
      } else {
        const allIds: string[] = []
        for (const d of doc.allDocs()) {
          for (const id of d.getAllNodeIds()) allIds.push(id)
        }
        ids = allIds
      }
      const batches = collectItems(ids, false)
      if (batches.size > 0) {
        markBatchesLoading(batches)
        processUpdates(resolveItems(batches))
      }
    },

    refreshNode(nodeId: string) {
      if (disposed) return
      const batches = collectItems([nodeId], true)
      processUpdates(resolveItems(batches))
    },

    async refreshField(
      nodeId: string,
      fieldPath: string,
      inputOverride?: unknown,
    ): Promise<unknown> {
      if (disposed) return undefined

      const ext = getNodeExternalFields(nodeId)
      if (!ext) return undefined

      const path = fieldPath.split('.')
      const descriptor = ext.fields.find((d) =>
        matchesWildcardPath(path, d.path),
      )
      if (!descriptor) return undefined

      const input =
        inputOverride ?? getInputAtPath(ext.props, path, descriptor.inputSchema)
      if (input == null) return undefined

      const batches = new Map([
        [descriptor.resolver, { descriptor, items: [{ nodeId, path, input }] }],
      ])
      await processUpdates(resolveItems(batches))
      return data.get(nodeId)?.[fieldPath]?.data
    },

    observe(options?: { debounceMs?: number }) {
      if (disposed) return () => {}

      stopObserving()
      observeDebounceMs =
        options?.debounceMs ?? config.debounceMs ?? DEFAULT_OBSERVE_DEBOUNCE_MS

      const cleanups: Array<() => void> = []

      const observedMaps = new Map<object, () => void>()

      function observeDoc(d: PageDocument<TRegistry>) {
        const vm = d.tree.valuesMap
        if (observedMaps.has(vm)) return
        knownValueMaps.add(vm)
        vm.observeDeep(onValuesChange)
        observedMaps.set(vm, () => {
          vm.unobserveDeep(onValuesChange)
          knownValueMaps.delete(vm)
        })
      }

      function onSymbolReady(symbolId: string) {
        invalidateNodeDocCache()
        for (const d of doc.allDocs()) {
          const child = d.getSymbolPageDoc(symbolId)
          if (child) {
            observeAndWatch(child)
            scheduleFetchForDoc(child)
            break
          }
        }
      }

      function scheduleFetchForDoc(d: PageDocument<TRegistry>) {
        for (const nodeId of d.getAllNodeIds()) {
          if (getNodeExternalFields(nodeId)) {
            scheduleFetch(nodeId)
          }
        }
      }

      function observeAndWatch(d: PageDocument<TRegistry>) {
        observeDoc(d)
        d.onSymbolDocReady(onSymbolReady)
        cleanups.push(() => d.offSymbolDocReady(onSymbolReady))
      }

      for (const d of doc.allDocs()) {
        observeAndWatch(d)
      }

      observeCleanup = () => {
        for (const unobserve of observedMaps.values()) {
          unobserve()
        }
        observedMaps.clear()
        for (const cleanup of cleanups) cleanup()
        cleanups.length = 0
      }

      return stopObserving
    },

    dispose() {
      disposed = true
      stopObserving()
      data.clear()
      listeners.clear()
      nodeDocCache.clear()
      knownValueMaps.clear()
    },
  }
}

export type ExternalDataStore<
  TRegistry extends SchemaRegistry = SchemaRegistry,
> = ReturnType<typeof createExternalDataStore<TRegistry>>
