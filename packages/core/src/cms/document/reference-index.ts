import * as Y from 'yjs'

import {
  type ReferenceKind,
  collectMarkerKeys,
  referenceKey,
} from '#cms/static/serialize.js'
import { eventBranchKey } from '#yjs/event-branch-key.js'
import { yValueToJSON } from '#yjs/proxy/json.js'

import {
  type NodeMap,
  type NodeValues,
  nodeMapProps,
  nodeMapType,
  symbolRefId,
} from './node-map.js'
import { NODE_TYPE_SYMBOL_REF } from './types.js'

const META_OWNER = '$meta'
const SYMBOL_PREFIX = referenceKey('symbol', '')

function projectFragment(node: unknown): unknown {
  if (node instanceof Y.XmlText) {
    return node.toDelta().map((op: { attributes?: unknown }) => op.attributes)
  }
  if (!(node instanceof Y.XmlFragment)) return null
  const content = node.toArray().map((child) => projectFragment(child))
  return node instanceof Y.XmlElement
    ? { type: node.nodeName, attrs: node.getAttributes(), content }
    : content
}

function markerKeys(value: unknown, out = new Set<string>()) {
  collectMarkerKeys(yValueToJSON(value, projectFragment), out)
  return out
}

function symbolKey(node: NodeMap) {
  const symbolId =
    nodeMapType(node) === NODE_TYPE_SYMBOL_REF ? symbolRefId(node) : null
  return symbolId ? referenceKey('symbol', symbolId) : null
}

function ownerKeys(node: NodeMap | null | undefined) {
  const keys = new Set<string>()
  if (!node) return keys
  const symbol = symbolKey(node)
  if (symbol) keys.add(symbol)
  return markerKeys(nodeMapProps(node), keys)
}

function scanOwners(values: NodeValues, key: string) {
  const matches = key.startsWith(SYMBOL_PREFIX)
    ? (node: NodeMap) => symbolKey(node) === key
    : (node: NodeMap) => ownerKeys(node).has(key)
  const owners: string[] = []
  for (const [owner, node] of values) {
    if (node && matches(node)) owners.push(owner)
  }
  return owners
}

function createOwnerIndex(keysOf: (owner: string) => Set<string>) {
  const keysByOwner = new Map<string, Set<string>>()
  const ownersByKey = new Map<string, Set<string>>()
  const listeners = new Set<(added: string[]) => void>()

  function link(owner: string, keys: Set<string>, added: string[]) {
    for (const key of keys) {
      const owners = ownersByKey.get(key)
      if (owners) {
        owners.add(owner)
      } else {
        ownersByKey.set(key, new Set([owner]))
        added.push(key)
      }
    }
  }

  function unlink(owner: string, keys: Set<string>) {
    for (const key of keysByOwner.get(owner) ?? []) {
      if (keys.has(key)) continue
      const owners = ownersByKey.get(key)
      owners?.delete(owner)
      if (owners?.size === 0) ownersByKey.delete(key)
    }
    if (keys.size > 0) keysByOwner.set(owner, keys)
    else keysByOwner.delete(owner)
  }

  function flush(dirty: Iterable<string>) {
    const next = new Map<string, Set<string>>()
    for (const owner of dirty) next.set(owner, keysOf(owner))
    const added: string[] = []
    for (const [owner, keys] of next) link(owner, keys, added)
    for (const [owner, keys] of next) unlink(owner, keys)
    if (added.length === 0) return
    for (const listener of listeners) listener(added)
  }

  return { ownersByKey, listeners, flush }
}

export function createReferenceIndex(deps: {
  values: NodeValues
  meta: Y.Map<unknown>
}) {
  const { values, meta } = deps
  const { ownersByKey, listeners, flush } = createOwnerIndex((owner) =>
    owner === META_OWNER ? markerKeys(meta) : ownerKeys(values.get(owner)),
  )

  flush([...values.keys(), META_OWNER])

  const onValues: Parameters<typeof values.observeDeep>[0] = (events) => {
    const dirty = new Set<string>()
    for (const event of events) {
      if (event.target === values) {
        for (const owner of event.keys.keys()) dirty.add(owner)
        continue
      }
      const owner = eventBranchKey(values, event.target)
      if (owner) dirty.add(owner)
    }
    flush(dirty)
  }
  const onMeta = () => flush([META_OWNER])
  values.observeDeep(onValues)
  meta.observeDeep(onMeta)

  return {
    destroy() {
      values.unobserveDeep(onValues)
      meta.unobserveDeep(onMeta)
      listeners.clear()
    },
    has(key: string) {
      return ownersByKey.has(key)
    },
    ids(kind: ReferenceKind) {
      const prefix = referenceKey(kind, '')
      const ids: string[] = []
      for (const key of ownersByKey.keys()) {
        if (key.startsWith(prefix)) ids.push(key.slice(prefix.length))
      }
      return ids
    },
    owners(key: string): ReadonlySet<string> | undefined {
      return ownersByKey.get(key)
    },
    /** Owners read from live content, exact inside an open transaction. */
    scan(key: string) {
      return scanOwners(values, key)
    },
    subscribe(listener: (added: string[]) => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
