import type { z } from 'zod'
import type {
  ComponentSchemaInput,
  ExternalFieldDescriptor,
} from '@/lib/schema/cms'
import type { PageDocument, SchemaRegistry } from './document'

export interface ExternalResolverInput {
  nodeId: string
  path: string[]
  input: Record<string, unknown>
}

export interface ExternalResolverResult {
  input: Record<string, unknown>
  data: unknown
}

export type ExternalResolver = (
  inputs: ExternalResolverInput[],
) => Promise<ExternalResolverResult[]>

export type ExternalResolverRegistry = Record<string, ExternalResolver>

export type ExternalFieldStatus = 'loading' | 'resolved' | 'error'

export interface ExternalFieldEntry {
  status: ExternalFieldStatus
  data: unknown
  error: unknown
  input: Record<string, unknown>
}

export type NodeExternalData = Record<string, ExternalFieldEntry>

type NodeDataMap = Map<string, NodeExternalData>

type Listener = () => void

interface PendingFetch {
  timer: ReturnType<typeof setTimeout>
  nodeIds: Set<string>
}

export interface ExternalDataStoreConfig<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>
  resolvers: ExternalResolverRegistry
  debounceMs?: number
}

export function createExternalDataStore<TRegistry extends SchemaRegistry>(
  config: ExternalDataStoreConfig<TRegistry>,
) {
  const { doc, resolvers, debounceMs = 150 } = config

  const data: NodeDataMap = new Map()
  const listeners = new Map<string | null, Set<Listener>>()
  const nodeCleanups = new Map<string, () => void>()
  let pending: PendingFetch | null = null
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
    let current: unknown = props
    for (const segment of path) {
      if (current == null || typeof current !== 'object') return null
      current = (current as Record<string, unknown>)[segment]
    }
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

  function pathKey(path: string[]) {
    return path.join('.')
  }

  function setNodeFieldEntry(
    nodeId: string,
    fieldPath: string,
    entry: ExternalFieldEntry,
  ) {
    let nodeData = data.get(nodeId)
    if (!nodeData) {
      nodeData = {}
      data.set(nodeId, nodeData)
    }
    nodeData[fieldPath] = entry
  }

  function scheduleFetch(nodeIds: Iterable<string>) {
    if (disposed) return

    if (pending) {
      for (const id of nodeIds) pending.nodeIds.add(id)
      return
    }

    const nodeIdSet = new Set(nodeIds)
    const timer = setTimeout(() => {
      pending = null
      executeFetch(nodeIdSet)
    }, debounceMs)

    pending = { timer, nodeIds: nodeIdSet }
  }

  async function executeFetch(nodeIds: Set<string>) {
    if (disposed) return

    const batches = new Map<
      string,
      { descriptor: ExternalFieldDescriptor; items: ExternalResolverInput[] }
    >()

    for (const nodeId of nodeIds) {
      const node = doc.getNode(nodeId)
      if (!node || node.type === '$slot' || !node.props) continue

      const externalFields = getExternalFields(node.type)
      if (!externalFields) continue

      for (const descriptor of externalFields) {
        const input = getInputAtPath(
          node.props as Record<string, unknown>,
          descriptor.path,
          descriptor.inputSchema,
        )
        if (!input) continue

        const pk = pathKey(descriptor.path)

        const existing = data.get(nodeId)?.[pk]
        if (
          existing?.status === 'resolved' &&
          shallowEqual(existing.input, input)
        ) {
          continue
        }

        setNodeFieldEntry(nodeId, pk, {
          status: 'loading',
          data: existing?.data ?? undefined,
          error: undefined,
          input,
        })
        notify(nodeId)

        const resolverKey = descriptor.resolver
        let batch = batches.get(resolverKey)
        if (!batch) {
          batch = { descriptor, items: [] }
          batches.set(resolverKey, batch)
        }
        batch.items.push({ nodeId, path: descriptor.path, input })
      }
    }

    const promises: Promise<void>[] = []

    for (const [resolverKey, batch] of batches) {
      const resolver = resolvers[resolverKey]
      if (!resolver) {
        for (const item of batch.items) {
          setNodeFieldEntry(item.nodeId, pathKey(item.path), {
            status: 'error',
            data: undefined,
            error: new Error(`Resolver "${resolverKey}" not found`),
            input: item.input,
          })
          notify(item.nodeId)
        }
        continue
      }

      promises.push(
        resolver(batch.items)
          .then((results) => {
            for (let i = 0; i < batch.items.length; i++) {
              const item = batch.items[i]
              const result = results[i]
              if (disposed) return
              setNodeFieldEntry(item.nodeId, pathKey(item.path), {
                status: 'resolved',
                data: result?.data,
                error: undefined,
                input: item.input,
              })
              notify(item.nodeId)
            }
          })
          .catch((error) => {
            for (const item of batch.items) {
              if (disposed) return
              setNodeFieldEntry(item.nodeId, pathKey(item.path), {
                status: 'error',
                data: undefined,
                error,
                input: item.input,
              })
              notify(item.nodeId)
            }
          }),
      )
    }

    await Promise.all(promises)
  }

  function subscribeToNode(nodeId: string) {
    if (nodeCleanups.has(nodeId)) return

    const node = doc.getNode(nodeId)
    if (!node || node.type === '$slot') return

    const externalFields = getExternalFields(node.type)
    if (!externalFields) return

    const onChange = () => {
      scheduleFetch([nodeId])
    }

    doc.tree.observeNode(nodeId, onChange)
    nodeCleanups.set(nodeId, () => {
      doc.tree.unobserveNode(nodeId, onChange)
    })
  }

  function unsubscribeFromNode(nodeId: string) {
    const cleanup = nodeCleanups.get(nodeId)
    if (cleanup) {
      cleanup()
      nodeCleanups.delete(nodeId)
    }
    data.delete(nodeId)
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

    trackNode(nodeId: string) {
      subscribeToNode(nodeId)
      scheduleFetch([nodeId])
    },

    untrackNode(nodeId: string) {
      unsubscribeFromNode(nodeId)
    },

    fetchAll(nodeIds: string[]) {
      const nodesWithExternal: string[] = []
      for (const nodeId of nodeIds) {
        const node = doc.getNode(nodeId)
        if (!node || node.type === '$slot') continue
        const externalFields = getExternalFields(node.type)
        if (externalFields) {
          subscribeToNode(nodeId)
          nodesWithExternal.push(nodeId)
        }
      }
      if (nodesWithExternal.length > 0) {
        scheduleFetch(nodesWithExternal)
      }
    },

    dispose() {
      disposed = true
      if (pending) {
        clearTimeout(pending.timer)
        pending = null
      }
      for (const cleanup of nodeCleanups.values()) cleanup()
      nodeCleanups.clear()
      data.clear()
      listeners.clear()
    },
  }
}

export type ExternalDataStore<TRegistry extends SchemaRegistry> = ReturnType<
  typeof createExternalDataStore<TRegistry>
>

function shallowEqual(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): boolean {
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  for (const key of keysA) {
    if (a[key] !== b[key]) return false
  }
  return true
}
