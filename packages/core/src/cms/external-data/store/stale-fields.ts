import type { ExternalFieldDescriptor } from '#schema'

import type { NodeDataMap, StoredFieldEntry, StoredNodeData } from '../types.js'
import type { NodeFieldIndex, ScopedFieldPath } from './node-field-index.js'

import { inputCacheKey } from '../entry.js'
import { getInputAtPath } from '../scope.js'

interface TrackerDeps {
  data: NodeDataMap
  index: NodeFieldIndex
}

const emptyStaleFields: readonly string[] = Object.freeze([])

const sameFields = (a: readonly string[], b: readonly string[]) =>
  a === b || (a.length === b.length && a.every((field, i) => field === b[i]))

function differsFromLiveInput(
  entry: StoredFieldEntry | undefined,
  liveInput: unknown,
) {
  if (liveInput == null) return false
  if (!entry) return true
  return (
    entry.status === 'resolved' && inputCacheKey(liveInput) !== entry.inputKey
  )
}

function fieldIsStale(
  nodeData: StoredNodeData | undefined,
  { descriptor, fieldPath, props, path }: ScopedFieldPath,
) {
  if (descriptor.refetch === 'always') return false
  const entry = nodeData?.[fieldPath]
  return (
    entry?.status !== 'loading' &&
    differsFromLiveInput(
      entry,
      getInputAtPath(props, path, descriptor.inputSchema),
    )
  )
}

function computeStaleFields({ data, index }: TrackerDeps, nodeId: string) {
  const nodeData = data.get(nodeId)
  const stale: string[] = []
  for (const scoped of index.inScopeFieldPaths(nodeId)) {
    if (fieldIsStale(nodeData, scoped)) stale.push(scoped.fieldPath)
  }
  return stale.length > 0 ? stale : emptyStaleFields
}

function isFieldStale(
  { data, index }: TrackerDeps,
  nodeId: string,
  fieldPath: string,
) {
  const entry = data.get(nodeId)?.[fieldPath]
  if (entry?.status !== 'resolved') return false
  const found = index.findFieldDescriptor(nodeId, fieldPath)
  if (!found) return false
  const { ext, path, descriptor } = found
  return differsFromLiveInput(
    entry,
    getInputAtPath(ext.props, path, descriptor.inputSchema),
  )
}

/** Drops entries no in-scope descriptor owns, so another union branch's result never counts as fetched. */
export function dropOutOfScopeEntries(
  { data, index }: TrackerDeps,
  nodeId: string,
) {
  const nodeData = data.get(nodeId)
  if (!nodeData) return false
  const inScope = new Map<string, ExternalFieldDescriptor>()
  for (const { fieldPath, descriptor } of index.inScopeFieldPaths(nodeId)) {
    inScope.set(fieldPath, descriptor)
  }
  let changed = false
  const next: StoredNodeData = {}
  for (const [path, entry] of Object.entries(nodeData)) {
    if (inScope.get(path) === entry.descriptor) next[path] = entry
    else changed = true
  }
  if (!changed) return false
  if (Object.keys(next).length === 0) return data.delete(nodeId)
  data.set(nodeId, next)
  return true
}

export function createStaleTracker(deps: TrackerDeps) {
  const staleFieldsCache = new Map<string, readonly string[]>()

  function update(nodeId: string) {
    const newStale = computeStaleFields(deps, nodeId)
    if (sameFields(get(nodeId), newStale)) return false
    if (newStale === emptyStaleFields) {
      staleFieldsCache.delete(nodeId)
    } else {
      staleFieldsCache.set(nodeId, Object.freeze(newStale))
    }
    return true
  }

  function get(nodeId: string) {
    return staleFieldsCache.get(nodeId) ?? emptyStaleFields
  }

  return {
    update,
    get,
    isFieldStale: (nodeId: string, fieldPath: string) =>
      isFieldStale(deps, nodeId, fieldPath),
    dropOutOfScopeEntries: (nodeId: string) =>
      dropOutOfScopeEntries(deps, nodeId),
    clear: () => staleFieldsCache.clear(),
  }
}

export type StaleTracker = ReturnType<typeof createStaleTracker>
