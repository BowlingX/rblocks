import type { NodeDataMap, NodeExternalData } from '../types.js'
import type { NodeFieldIndex, ScopedFieldPath } from './node-field-index.js'

import { inputCacheKey } from '../entry.js'
import { getInputAtPath } from '../scope.js'

function fieldIsStale(
  nodeData: NodeExternalData | undefined,
  scoped: ScopedFieldPath,
): boolean {
  if (scoped.descriptor.refetch === 'always') return false
  const entry = nodeData?.[scoped.fieldPath]
  if (entry?.status === 'loading') return false

  const liveInput = getInputAtPath(
    scoped.props,
    scoped.path,
    scoped.descriptor.inputSchema,
  )
  if (liveInput == null) return false

  return staleEntryFor(entry, liveInput)
}

function staleEntryFor(
  entry: NodeExternalData[string] | undefined,
  liveInput: unknown,
): boolean {
  if (!entry) return true
  return (
    entry.status === 'resolved' && inputCacheKey(liveInput) !== entry.inputKey
  )
}

export function createStaleTracker(deps: {
  data: NodeDataMap
  index: NodeFieldIndex
}) {
  const { data, index } = deps
  const staleFieldsCache = new Map<string, string[]>()
  const emptyStaleFields: string[] = []

  function computeStaleFields(nodeId: string): string[] {
    const ext = index.getNodeExternalFields(nodeId)
    if (!ext) return emptyStaleFields

    const nodeData = data.get(nodeId)
    const stale: string[] = []
    for (const scoped of index.inScopeFieldPaths(nodeId)) {
      if (fieldIsStale(nodeData, scoped)) {
        stale.push(scoped.fieldPath)
      }
    }

    return stale.length > 0 ? stale : emptyStaleFields
  }

  function update(nodeId: string): boolean {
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

  function get(nodeId: string): string[] {
    return staleFieldsCache.get(nodeId) ?? emptyStaleFields
  }

  function isFieldStale(nodeId: string, fieldPath: string): boolean {
    const entry = data.get(nodeId)?.[fieldPath]
    if (!entry || entry.status !== 'resolved') return false

    const found = index.findFieldDescriptor(nodeId, fieldPath)
    if (!found) return false

    const { ext, path, descriptor } = found
    const liveInput = getInputAtPath(ext.props, path, descriptor.inputSchema)
    return liveInput == null
      ? false
      : inputCacheKey(liveInput) !== entry.inputKey
  }

  function dropOutOfScopeEntries(nodeId: string): boolean {
    const nodeData = data.get(nodeId)
    if (!nodeData) return false

    if (!index.getNodeExternalFields(nodeId)) {
      data.delete(nodeId)
      return true
    }

    const validPaths = new Set<string>()
    for (const { fieldPath } of index.inScopeFieldPaths(nodeId)) {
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

  function clear() {
    staleFieldsCache.clear()
  }

  return { update, get, isFieldStale, dropOutOfScopeEntries, clear }
}

export type StaleTracker = ReturnType<typeof createStaleTracker>
