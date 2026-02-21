import { get } from 'es-toolkit/compat'
import type { z } from 'zod'
import type {
  AdapterContext,
  ComponentSchemaInput,
  ExternalFieldDescriptor,
  ExternalFieldStatus,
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

export function createExternalDataStore<TRegistry extends SchemaRegistry>(
  config: ExternalDataStoreConfig<TRegistry>,
) {
  const { doc, resolve } = config

  const data: NodeDataMap = new Map()
  const listeners = new Map<string | null, Set<Listener>>()
  const resolverGenerations = new Map<string, number>()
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

  function applyUpdate({ nodeId, fieldPath, entry }: FieldUpdate) {
    const existing = data.get(nodeId)
    data.set(nodeId, { ...existing, [fieldPath]: entry })
    notify(nodeId)
  }

  function nextGeneration(resolverKey: string) {
    const gen = (resolverGenerations.get(resolverKey) ?? 0) + 1
    resolverGenerations.set(resolverKey, gen)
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

      for (const descriptor of externalFields) {
        const concretePaths = expandWildcardPaths(
          node.props as Record<string, unknown>,
          descriptor.path,
        )

        for (const path of concretePaths) {
          const input = getInputAtPath(
            node.props as Record<string, unknown>,
            path,
            descriptor.inputSchema,
          )
          if (!input) continue

          const fieldPath = pathKey(path)

          if (!skipEqualCheck) {
            const existing = data.get(nodeId)?.[fieldPath]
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

    const generations = new Map<string, number>()
    for (const [resolverKey] of batchEntries) {
      generations.set(resolverKey, nextGeneration(resolverKey))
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
      for (const [resolverKey, batch] of batchEntries) {
        if (
          resolverGenerations.get(resolverKey) !== generations.get(resolverKey)
        )
          continue
        for (const item of batch.items) {
          yield {
            nodeId: item.nodeId,
            fieldPath: pathKey(item.path),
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
      const [resolverKey, batch] = batchEntries[idx]
      if (resolverGenerations.get(resolverKey) !== generations.get(resolverKey))
        continue

      const response = responses[idx]
      if (response.error !== undefined) {
        for (const item of batch.items) {
          yield {
            nodeId: item.nodeId,
            fieldPath: pathKey(item.path),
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
          yield {
            nodeId: batch.items[i].nodeId,
            fieldPath: pathKey(batch.items[i].path),
            entry: {
              status: 'resolved',
              data: response.data[i],
              error: undefined,
              input: batch.items[i].input,
              inputKey: inputCacheKey(batch.items[i].input),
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

    dispose() {
      disposed = true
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
