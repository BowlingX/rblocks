import type { z } from 'zod'
import type {
  ComponentSchemaInput,
  ExternalFieldDescriptor,
  ExternalFieldStatus,
  ResolverContext,
  ResolverDefinition,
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
  context: ResolverContext,
) => Promise<ExternalResolverResult[]>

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
  const resolverControllers = new Map<string, AbortController>()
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

  function pk(path: string[]) {
    return path.join('.')
  }

  function setNodeFieldEntry(
    nodeId: string,
    fieldPath: string,
    entry: ExternalFieldEntry,
  ) {
    const existing = data.get(nodeId)
    data.set(nodeId, { ...existing, [fieldPath]: entry })
  }

  function scheduleFetch(nodeIds: Iterable<string>, skipEqualCheck = false) {
    if (disposed) return

    if (pending) {
      for (const id of nodeIds) pending.nodeIds.add(id)
      return
    }

    const nodeIdSet = new Set(nodeIds)
    const timer = setTimeout(() => {
      pending = null
      executeFetch(nodeIdSet, skipEqualCheck)
    }, debounceMs)

    pending = { timer, nodeIds: nodeIdSet }
  }

  async function executeFetch(nodeIds: Set<string>, skipEqualCheck = false) {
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

        const fieldPath = pk(descriptor.path)

        if (!skipEqualCheck) {
          const existing = data.get(nodeId)?.[fieldPath]
          if (
            existing?.status === 'resolved' &&
            existing.inputKey === inputCacheKey(input)
          ) {
            continue
          }
        }

        const existing = data.get(nodeId)?.[fieldPath]
        const key = inputCacheKey(input)
        setNodeFieldEntry(nodeId, fieldPath, {
          status: 'loading',
          data: existing?.data ?? undefined,
          error: undefined,
          input,
          inputKey: key,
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
          setNodeFieldEntry(item.nodeId, pk(item.path), {
            status: 'error',
            data: undefined,
            error: new Error(`Resolver "${resolverKey}" not found`),
            input: item.input,
            inputKey: inputCacheKey(item.input),
          })
          notify(item.nodeId)
        }
        continue
      }

      resolverControllers.get(resolverKey)?.abort()
      const controller = new AbortController()
      resolverControllers.set(resolverKey, controller)

      promises.push(
        resolver(batch.items, { signal: controller.signal })
          .then((results) => {
            for (let i = 0; i < batch.items.length; i++) {
              const item = batch.items[i]
              const result = results[i]
              if (disposed) return
              setNodeFieldEntry(item.nodeId, pk(item.path), {
                status: 'resolved',
                data: result?.data,
                error: undefined,
                input: item.input,
                inputKey: inputCacheKey(item.input),
              })
              notify(item.nodeId)
            }
          })
          .catch((error) => {
            if (error instanceof DOMException && error.name === 'AbortError')
              return
            for (const item of batch.items) {
              if (disposed) return
              setNodeFieldEntry(item.nodeId, pk(item.path), {
                status: 'error',
                data: undefined,
                error,
                input: item.input,
                inputKey: inputCacheKey(item.input),
              })
              notify(item.nodeId)
            }
          })
          .finally(() => {
            if (resolverControllers.get(resolverKey) === controller) {
              resolverControllers.delete(resolverKey)
            }
          }),
      )
    }

    await Promise.all(promises)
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

      const descriptor = externalFields.find((d) => pk(d.path) === fieldPath)
      if (!descriptor) return false

      const liveInput = getInputAtPath(
        node.props as Record<string, unknown>,
        descriptor.path,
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
      const nodesWithExternal: string[] = []
      for (const nodeId of nodeIds) {
        const node = doc.getNode(nodeId)
        if (!node || node.type === '$slot') continue
        const externalFields = getExternalFields(node.type)
        if (externalFields) {
          nodesWithExternal.push(nodeId)
        }
      }
      if (nodesWithExternal.length > 0) {
        scheduleFetch(nodesWithExternal)
      }
    },

    refreshNode(nodeId: string) {
      scheduleFetch([nodeId], true)
    },

    refreshField(nodeId: string, fieldPath: string) {
      if (disposed) return

      const node = doc.getNode(nodeId)
      if (!node || node.type === '$slot' || !node.props) return

      const externalFields = getExternalFields(node.type)
      if (!externalFields) return

      const descriptor = externalFields.find((d) => pk(d.path) === fieldPath)
      if (!descriptor) return

      const input = getInputAtPath(
        node.props as Record<string, unknown>,
        descriptor.path,
        descriptor.inputSchema,
      )
      if (!input) return

      const fieldPk = pk(descriptor.path)
      const existing = data.get(nodeId)?.[fieldPk]
      const key = inputCacheKey(input)

      setNodeFieldEntry(nodeId, fieldPk, {
        status: 'loading',
        data: existing?.data ?? undefined,
        error: undefined,
        input,
        inputKey: key,
      })
      notify(nodeId)

      const resolverKey = descriptor.resolver
      const resolver = resolvers[resolverKey]
      if (!resolver) {
        setNodeFieldEntry(nodeId, fieldPk, {
          status: 'error',
          data: undefined,
          error: new Error(`Resolver "${resolverKey}" not found`),
          input,
          inputKey: key,
        })
        notify(nodeId)
        return
      }

      resolverControllers.get(resolverKey)?.abort()
      const controller = new AbortController()
      resolverControllers.set(resolverKey, controller)

      resolver([{ nodeId, path: descriptor.path, input }], {
        signal: controller.signal,
      })
        .then((results) => {
          if (disposed) return
          setNodeFieldEntry(nodeId, fieldPk, {
            status: 'resolved',
            data: results[0]?.data,
            error: undefined,
            input,
            inputKey: key,
          })
          notify(nodeId)
        })
        .catch((error) => {
          if (error instanceof DOMException && error.name === 'AbortError')
            return
          if (disposed) return
          setNodeFieldEntry(nodeId, fieldPk, {
            status: 'error',
            data: undefined,
            error,
            input,
            inputKey: key,
          })
          notify(nodeId)
        })
        .finally(() => {
          if (resolverControllers.get(resolverKey) === controller) {
            resolverControllers.delete(resolverKey)
          }
        })
    },

    dispose() {
      disposed = true
      if (pending) {
        clearTimeout(pending.timer)
        pending = null
      }
      for (const controller of resolverControllers.values()) {
        controller.abort()
      }
      resolverControllers.clear()
      data.clear()
      listeners.clear()
    },
  }
}

export type ExternalDataStore<TRegistry extends SchemaRegistry> = ReturnType<
  typeof createExternalDataStore<TRegistry>
>

export function buildResolverRegistry(
  ...resolvers: Pick<ResolverDefinition, 'name' | 'adapter'>[]
): ExternalResolverRegistry {
  const registry: ExternalResolverRegistry = {}
  for (const def of resolvers) {
    registry[def.name] = async (inputs, context) => {
      const results = await def.adapter(
        inputs.map((i) => i.input),
        context,
      )
      return inputs.map((input, i) => ({
        input: input.input,
        data: results[i],
      }))
    }
  }
  return registry
}

function inputCacheKey(input: Record<string, unknown>): string {
  return JSON.stringify(input)
}
