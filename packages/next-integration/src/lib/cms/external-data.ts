import { get } from 'es-toolkit/compat'
import type * as Y from 'yjs'
import type { z } from 'zod'
import type {
  AdapterContext,
  ComponentSchemaInput,
  ExternalFieldDescriptor,
  ExternalFieldStatus,
  ExternalRefetchMode,
} from '@/lib/schema/cms'
import type { PageDocument, SchemaRegistry } from './document'
import {
  expandWildcardPaths,
  matchesWildcardPath,
  pathKey,
} from './wildcard-paths'

export interface ResolveRequest {
  resolver: string
  inputs: Record<string, unknown>[]
}

export interface ResolveResponse {
  data?: unknown[]
  error?: string
}

export type ResolveAction = (
  requests: ResolveRequest[],
) => Promise<ResolveResponse[]>

export type ExternalResolver = (
  inputs: Record<string, unknown>[],
  context: AdapterContext,
) => Promise<unknown[]>

export type ExternalResolverRegistry = Record<string, ExternalResolver>

export type { ExternalFieldStatus }

export interface ExternalFieldEntry {
  status: ExternalFieldStatus
  data: unknown
  error: unknown
  input: Record<string, unknown>
  inputKey: string
}

export type NodeExternalData = Record<string, ExternalFieldEntry>

type NodeDataMap = Map<string, NodeExternalData>

type Listener = () => void

export function isDescriptorInScope(
  props: Record<string, unknown>,
  descriptor: ExternalFieldDescriptor,
): boolean {
  if (!descriptor.scope) return true
  return (
    get(props, descriptor.scope.discriminatorPath) ===
    descriptor.scope.discriminatorValue
  )
}

interface FetchItem {
  nodeId: string
  path: string[]
  input: Record<string, unknown>
}

interface FieldUpdate {
  nodeId: string
  fieldPath: string
  entry: ExternalFieldEntry
}

export interface ExternalDataStoreConfig<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>
  resolve: ResolveAction
}

const DEFAULT_OBSERVE_DEBOUNCE_MS = 250

export function createExternalDataStore<TRegistry extends SchemaRegistry>(
  config: ExternalDataStoreConfig<TRegistry>,
) {
  const { doc, resolve } = config

  const data: NodeDataMap = new Map()
  const listeners = new Map<string | null, Set<Listener>>()
  const fieldGenerations = new Map<string, number>()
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

  function getExternalFields(
    nodeType: string,
  ): ExternalFieldDescriptor[] | null {
    const schema = doc.registry[nodeType] as
      | (ComponentSchemaInput & { externalFields?: ExternalFieldDescriptor[] })
      | undefined
    return schema?.externalFields?.length ? schema.externalFields : null
  }

  function getInputAtPath(
    props: Record<string, unknown>,
    path: string[],
    inputSchema: z.ZodTypeAny,
  ): Record<string, unknown> | null {
    const current = get(props, path)
    if (current == null || typeof current !== 'object') return null
    const shape = 'shape' in inputSchema ? inputSchema.shape : null
    if (!shape) return current as Record<string, unknown>
    const inputKeys = Object.keys(shape as Record<string, unknown>)
    const result: Record<string, unknown> = {}
    for (const key of inputKeys) {
      result[key] = (current as Record<string, unknown>)[key]
    }
    return result
  }

  function computeStaleFields(nodeId: string): string[] {
    const node = doc.getNode(nodeId)
    if (!node || node.type === '$slot' || !node.props) return emptyStaleFields

    const externalFields = getExternalFields(node.type)
    if (!externalFields) return emptyStaleFields

    const nodeData = data.get(nodeId)
    const props = node.props as Record<string, unknown>
    const stale: string[] = []
    for (const descriptor of externalFields) {
      if (descriptor.refetch === 'always') continue
      if (!isDescriptorInScope(props, descriptor)) continue
      const concretePaths = expandWildcardPaths(props, descriptor.path)
      for (const path of concretePaths) {
        const fieldPath = pathKey(path)
        const entry = nodeData?.[fieldPath]

        if (entry?.status === 'loading') continue

        const liveInput = getInputAtPath(props, path, descriptor.inputSchema)
        if (!liveInput) continue

        if (
          !entry ||
          (entry.status === 'resolved' &&
            inputCacheKey(liveInput) !== entry.inputKey)
        ) {
          stale.push(fieldPath)
        }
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

  function markBatchesLoading(
    batches: Map<
      string,
      { descriptor: ExternalFieldDescriptor; items: FetchItem[] }
    >,
  ) {
    for (const [, batch] of batches) {
      for (const item of batch.items) {
        const fp = pathKey(item.path)
        const existing = data.get(item.nodeId)
        data.set(item.nodeId, {
          ...existing,
          [fp]: {
            status: 'loading' as const,
            data: existing?.[fp]?.data ?? undefined,
            error: undefined,
            input: item.input,
            inputKey: inputCacheKey(item.input),
          },
        })
      }
    }
  }

  function fieldKey(nodeId: string, fieldPath: string) {
    return `${nodeId}:${fieldPath}`
  }

  function nextFieldGeneration(nodeId: string, fieldPath: string) {
    const key = fieldKey(nodeId, fieldPath)
    const gen = (fieldGenerations.get(key) ?? 0) + 1
    fieldGenerations.set(key, gen)
    return gen
  }

  function collectItems(
    nodeIds: Iterable<string>,
    skipEqualCheck: boolean,
  ): Map<string, { descriptor: ExternalFieldDescriptor; items: FetchItem[] }> {
    const batches = new Map<
      string,
      { descriptor: ExternalFieldDescriptor; items: FetchItem[] }
    >()

    for (const nodeId of nodeIds) {
      const node = doc.getNode(nodeId)
      if (!node || node.type === '$slot' || !node.props) continue

      const externalFields = getExternalFields(node.type)
      if (!externalFields) continue

      const props = node.props as Record<string, unknown>

      for (const descriptor of externalFields) {
        if (!isDescriptorInScope(props, descriptor)) continue

        const concretePaths = expandWildcardPaths(props, descriptor.path)

        for (const path of concretePaths) {
          const input = getInputAtPath(props, path, descriptor.inputSchema)
          if (!input) continue

          const fieldPath = pathKey(path)

          if (!skipEqualCheck) {
            const existing = data.get(nodeId)?.[fieldPath]
            if (existing?.status === 'loading') {
              continue
            }
            if (
              existing?.status === 'resolved' &&
              existing.inputKey === inputCacheKey(input)
            ) {
              continue
            }
          }

          const resolverKey = descriptor.resolver
          let batch = batches.get(resolverKey)
          if (!batch) {
            batch = { descriptor, items: [] }
            batches.set(resolverKey, batch)
          }
          batch.items.push({ nodeId, path, input })
        }
      }
    }

    return batches
  }

  async function* resolveItems(
    batches: Map<
      string,
      { descriptor: ExternalFieldDescriptor; items: FetchItem[] }
    >,
  ): AsyncGenerator<FieldUpdate> {
    const batchEntries = [...batches.entries()]
    if (batchEntries.length === 0) return

    for (const [, batch] of batchEntries) {
      for (const item of batch.items) {
        const existing = data.get(item.nodeId)?.[pathKey(item.path)]
        yield {
          nodeId: item.nodeId,
          fieldPath: pathKey(item.path),
          entry: {
            status: 'loading',
            data: existing?.data ?? undefined,
            error: undefined,
            input: item.input,
            inputKey: inputCacheKey(item.input),
          },
        }
      }
    }

    const itemGenerations = new Map<string, number>()
    for (const [, batch] of batchEntries) {
      for (const item of batch.items) {
        const fp = pathKey(item.path)
        const gen = nextFieldGeneration(item.nodeId, fp)
        itemGenerations.set(fieldKey(item.nodeId, fp), gen)
      }
    }

    function isStale(nodeId: string, fp: string) {
      const key = fieldKey(nodeId, fp)
      return fieldGenerations.get(key) !== itemGenerations.get(key)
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
        for (const item of batch.items) {
          const fp = pathKey(item.path)
          if (isStale(item.nodeId, fp)) continue
          yield {
            nodeId: item.nodeId,
            fieldPath: fp,
            entry: {
              status: 'error',
              data: undefined,
              error,
              input: item.input,
              inputKey: inputCacheKey(item.input),
            },
          }
        }
      }
      return
    }

    for (let idx = 0; idx < batchEntries.length; idx++) {
      const [, batch] = batchEntries[idx]
      const response = responses[idx]

      if (response.error !== undefined) {
        for (const item of batch.items) {
          const fp = pathKey(item.path)
          if (isStale(item.nodeId, fp)) continue
          yield {
            nodeId: item.nodeId,
            fieldPath: fp,
            entry: {
              status: 'error',
              data: undefined,
              error: response.error,
              input: item.input,
              inputKey: inputCacheKey(item.input),
            },
          }
        }
      } else if (response.data) {
        for (let i = 0; i < batch.items.length; i++) {
          const item = batch.items[i]
          const fp = pathKey(item.path)
          if (isStale(item.nodeId, fp)) continue
          yield {
            nodeId: item.nodeId,
            fieldPath: fp,
            entry: {
              status: 'resolved',
              data: response.data[i],
              error: undefined,
              input: item.input,
              inputKey: inputCacheKey(item.input),
            },
          }
        }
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
      const node = doc.getNode(nodeId)
      if (!node || node.type === '$slot' || !node.props) continue

      const externalFields = getExternalFields(node.type)
      if (!externalFields) continue

      const hasAlways = externalFields.some((d) => d.refetch === 'always')
      const hasInitial = externalFields.some((d) => d.refetch === 'initial')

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

  function collectItemsByMode(nodeIds: string[], mode: ExternalRefetchMode) {
    const batches = new Map<
      string,
      { descriptor: ExternalFieldDescriptor; items: FetchItem[] }
    >()

    for (const nodeId of nodeIds) {
      const node = doc.getNode(nodeId)
      if (!node || node.type === '$slot' || !node.props) continue

      const externalFields = getExternalFields(node.type)
      if (!externalFields) continue

      const props = node.props as Record<string, unknown>

      for (const descriptor of externalFields) {
        if (descriptor.refetch !== mode) continue
        if (!isDescriptorInScope(props, descriptor)) continue

        const concretePaths = expandWildcardPaths(props, descriptor.path)

        for (const path of concretePaths) {
          const input = getInputAtPath(props, path, descriptor.inputSchema)
          if (!input) continue

          const fieldPath = pathKey(path)
          const existing = data.get(nodeId)?.[fieldPath]

          if (mode === 'initial' && existing) continue

          if (
            mode === 'always' &&
            existing?.status === 'resolved' &&
            existing.inputKey === inputCacheKey(input)
          ) {
            continue
          }

          const resolverKey = descriptor.resolver
          let batch = batches.get(resolverKey)
          if (!batch) {
            batch = { descriptor, items: [] }
            batches.set(resolverKey, batch)
          }
          batch.items.push({ nodeId, path, input })
        }
      }
    }

    return batches
  }

  // biome-ignore lint/suspicious/noExplicitAny: Y.js observeDeep callback signature
  function onValuesChange(events: Y.YEvent<any>[]) {
    if (disposed) return

    const valuesMap = doc.tree.valuesMap
    for (const event of events) {
      if (event.target === valuesMap) {
        for (const [nodeId, change] of event.changes.keys) {
          if (change.action !== 'add') continue
          const type = doc.getNodeType(nodeId)
          if (!type || type === '$slot') continue
          if (getExternalFields(type)) scheduleFetch(nodeId)
        }
      } else {
        const path = event.path
        if (path.length === 0 || typeof path[0] !== 'string') continue
        const nodeId = path[0]

        const type = doc.getNodeType(nodeId)
        if (!type || type === '$slot') continue

        const externalFields = getExternalFields(type)
        if (!externalFields) continue

        if (updateStaleFields(nodeId)) {
          notify(nodeId)
        }

        const node = doc.getNode(nodeId)
        if (!node?.props) continue

        const nodeData = data.get(nodeId)
        const nodeProps = node.props as Record<string, unknown>
        const hasAlways = externalFields.some(
          (d) => d.refetch === 'always' && isDescriptorInScope(nodeProps, d),
        )
        const hasUnfetched = externalFields.some((d) => {
          if (!isDescriptorInScope(nodeProps, d)) return false
          const paths = expandWildcardPaths(nodeProps, d.path)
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

      const node = doc.getNode(nodeId)
      if (!node || node.type === '$slot' || !node.props) return false

      const externalFields = getExternalFields(node.type)
      if (!externalFields) return false

      const path = fieldPath.split('.')
      const descriptor = externalFields.find((d) =>
        matchesWildcardPath(path, d.path),
      )
      if (!descriptor) return false

      const liveInput = getInputAtPath(
        node.props as Record<string, unknown>,
        path,
        descriptor.inputSchema,
      )
      return liveInput ? inputCacheKey(liveInput) !== entry.inputKey : false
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

    fetchAll(nodeIds: string[]) {
      if (disposed) return
      const nodesWithExternal: string[] = []
      for (const nodeId of nodeIds) {
        const type = doc.getNodeType(nodeId)
        if (!type || type === '$slot') continue
        if (getExternalFields(type)) {
          nodesWithExternal.push(nodeId)
        }
      }
      if (nodesWithExternal.length > 0) {
        const batches = collectItems(nodesWithExternal, false)
        if (batches.size > 0) {
          markBatchesLoading(batches)
          processUpdates(resolveItems(batches))
        }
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
      inputOverride?: Record<string, unknown>,
    ): Promise<unknown> {
      if (disposed) return undefined

      const node = doc.getNode(nodeId)
      if (!node || node.type === '$slot' || !node.props) return undefined

      const externalFields = getExternalFields(node.type)
      if (!externalFields) return undefined

      const path = fieldPath.split('.')
      const descriptor = externalFields.find((d) =>
        matchesWildcardPath(path, d.path),
      )
      if (!descriptor) return undefined

      const input =
        inputOverride ??
        getInputAtPath(
          node.props as Record<string, unknown>,
          path,
          descriptor.inputSchema,
        )
      if (!input) return undefined

      const batches = new Map([
        [descriptor.resolver, { descriptor, items: [{ nodeId, path, input }] }],
      ])
      await processUpdates(resolveItems(batches))
      return data.get(nodeId)?.[fieldPath]?.data
    },

    observe(options?: { debounceMs?: number }) {
      if (disposed) return () => {}

      observeDebounceMs = options?.debounceMs ?? DEFAULT_OBSERVE_DEBOUNCE_MS

      const valuesMap = doc.tree.valuesMap
      valuesMap.observeDeep(onValuesChange)

      observeCleanup = () => {
        valuesMap.unobserveDeep(onValuesChange)
      }

      return stopObserving
    },

    dispose() {
      disposed = true
      stopObserving()
      data.clear()
      listeners.clear()
    },
  }
}

export type ExternalDataStore<
  TRegistry extends SchemaRegistry = SchemaRegistry,
> = ReturnType<typeof createExternalDataStore<TRegistry>>

function inputCacheKey(input: Record<string, unknown>): string {
  return JSON.stringify(input)
}
