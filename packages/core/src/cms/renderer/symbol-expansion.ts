import { useSyncExternalStore } from 'react'

import type { PageDocument, SchemaRegistry } from '../document.js'

import { MAX_EXPANDED_NODES, symbolCycleExceeded } from '../symbol-cycle.js'

type AnyPageDocument = PageDocument<SchemaRegistry>

const NO_SYMBOLS: ReadonlySet<string> = new Set()

function countDoc(doc: AnyPageDocument) {
  const refs = new Map<string, number>()
  let nodes = 0
  for (const nodeId of doc.getAllNodeIds()) {
    nodes += 1
    const symbolId = doc.getSymbolRefId(nodeId)
    if (symbolId) refs.set(symbolId, (refs.get(symbolId) ?? 0) + 1)
  }
  return { nodes, refs }
}

type DocCounts = ReturnType<typeof countDoc>
type CountsOf = (doc: AnyPageDocument) => DocCounts

function expandedNodes(
  countsOf: CountsOf,
  doc: AnyPageDocument,
  ancestors: readonly string[],
  limit: number,
) {
  const { nodes, refs } = countsOf(doc)
  let total = nodes
  for (const [symbolId, count] of refs) {
    if (total > limit) break
    const symbolDoc = doc.getSymbolPageDoc(symbolId)
    if (!symbolDoc || symbolCycleExceeded(ancestors, symbolId)) continue
    const share = Math.floor((limit - total) / count)
    total +=
      count *
      expandedNodes(countsOf, symbolDoc, [...ancestors, symbolId], share)
  }
  return total
}

/**
 * Symbols referenced from `root` whose copies the canvas skips, so the page
 * stays within `budget` nodes. Empty while the whole expansion fits.
 */
export function oversizedSymbols(
  root: AnyPageDocument,
  countsOf: CountsOf = countDoc,
  budget = MAX_EXPANDED_NODES,
): ReadonlySet<string> {
  const ancestors = [root.documentId]
  if (expandedNodes(countsOf, root, ancestors, budget) <= budget) {
    return NO_SYMBOLS
  }
  const { nodes, refs } = countsOf(root)
  const refCount = [...refs.values()].reduce((sum, count) => sum + count, 0)
  const share = Math.floor((budget - nodes) / Math.max(refCount, 1))
  const oversized = new Set<string>()
  for (const symbolId of refs.keys()) {
    const symbolDoc = root.getSymbolPageDoc(symbolId)
    if (!symbolDoc || symbolCycleExceeded(ancestors, symbolId)) continue
    const path = [...ancestors, symbolId]
    if (expandedNodes(countsOf, symbolDoc, path, share) > share) {
      oversized.add(symbolId)
    }
  }
  return oversized
}

function createExpansionStore(root: AnyPageDocument) {
  const listeners = new Set<() => void>()
  const counts = new Map<AnyPageDocument, DocCounts>()
  const observed = new Map<AnyPageDocument, () => void>()
  let snapshot: ReadonlySet<string> | null = null

  const changed = () => {
    snapshot = null
    for (const listener of listeners) listener()
  }

  const observe = (doc: AnyPageDocument) => {
    const { structureMap } = doc.tree
    const onNodesChanged = () => {
      counts.delete(doc)
      changed()
    }
    structureMap.observe(onNodesChanged)
    observed.set(doc, () => structureMap.unobserve(onNodesChanged))
  }

  const countsOf = (doc: AnyPageDocument) => {
    let cached = counts.get(doc)
    if (!cached) {
      cached = countDoc(doc)
      counts.set(doc, cached)
      if (listeners.size > 0 && !observed.has(doc)) observe(doc)
    }
    return cached
  }

  return {
    subscribe(listener: () => void) {
      if (listeners.size === 0) root.onSymbolDocReady(changed)
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
        if (listeners.size > 0) return
        root.offSymbolDocReady(changed)
        for (const unobserve of observed.values()) unobserve()
        observed.clear()
        counts.clear()
        snapshot = null
      }
    },
    oversized() {
      if (snapshot) return snapshot
      const visited = new Set<AnyPageDocument>()
      const next = oversizedSymbols(root, (doc) => {
        visited.add(doc)
        return countsOf(doc)
      })
      if (listeners.size === 0) {
        counts.clear()
        return next
      }
      for (const [doc, unobserve] of observed) {
        if (visited.has(doc)) continue
        unobserve()
        observed.delete(doc)
        counts.delete(doc)
      }
      snapshot = next
      return next
    },
  }
}

const stores = new WeakMap<
  AnyPageDocument,
  ReturnType<typeof createExpansionStore>
>()

function expansionStoreOf(root: AnyPageDocument) {
  let store = stores.get(root)
  if (!store) {
    store = createExpansionStore(root)
    stores.set(root, store)
  }
  return store
}

const noSubscribe = () => () => {}

/** True when the canvas skips this top-level symbol reference to stay within the page's node budget. */
export function useOversizedSymbol(
  root: AnyPageDocument | null,
  symbolId: string | null,
) {
  const store = root ? expansionStoreOf(root) : null
  return useSyncExternalStore(
    store ? store.subscribe : noSubscribe,
    () => !!store && !!symbolId && store.oversized().has(symbolId),
    () => false,
  )
}
