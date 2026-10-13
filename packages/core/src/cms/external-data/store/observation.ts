import type * as Y from 'yjs'

import type { PageDocument, SchemaRegistry } from '#cms/document.js'

import { allDocsOf } from '#cms/document/create-page-document.js'
import { eventBranchKeyIn } from '#yjs/event-branch-key.js'

import type { NodeFieldIndex } from './node-field-index.js'

interface ObservationDeps {
  rootDoc: PageDocument<SchemaRegistry>
  index: NodeFieldIndex
  isDisposed: () => boolean
  onNodeEvent: (nodeId: string) => void
  scheduleFetch: (nodeId: string) => void
}

type ValuesEvent = Y.YEvent<Y.AbstractType<unknown>>

function scheduleIfExternal(deps: ObservationDeps, nodeIds: Iterable<string>) {
  for (const nodeId of nodeIds) {
    if (deps.index.getNodeExternalFields(nodeId)) deps.scheduleFetch(nodeId)
  }
}

function* addedKeys(event: ValuesEvent) {
  for (const [key, change] of event.changes.keys) {
    if (change.action === 'add') yield key
  }
}

function valuesListener(deps: ObservationDeps, knownValueMaps: Set<object>) {
  return (events: ValuesEvent[]) => {
    if (deps.isDisposed()) return
    for (const event of events) {
      if (knownValueMaps.has(event.target)) {
        scheduleIfExternal(deps, addedKeys(event))
        continue
      }
      const nodeId = eventBranchKeyIn(knownValueMaps, event.target)
      if (nodeId) deps.onNodeEvent(nodeId)
    }
  }
}

function watchDocs(
  deps: ObservationDeps,
  knownValueMaps: Set<object>,
  onValuesChange: ReturnType<typeof valuesListener>,
) {
  const cleanups: Array<() => void> = []
  const observedMaps = new Set<object>()

  function observeDoc(d: PageDocument<SchemaRegistry>) {
    const vm = d.tree.valuesMap
    if (observedMaps.has(vm)) return
    observedMaps.add(vm)
    knownValueMaps.add(vm)
    vm.observeDeep(onValuesChange)
    cleanups.push(() => {
      vm.unobserveDeep(onValuesChange)
      knownValueMaps.delete(vm)
    })
  }

  function onSymbolReady(symbolId: string) {
    deps.index.invalidateDocCache()
    for (const d of allDocsOf(deps.rootDoc)) {
      const child = d.getSymbolPageDoc(symbolId)
      if (!child) continue
      observeAndWatch(child)
      scheduleIfExternal(deps, child.getAllNodeIds())
      return
    }
  }

  function observeAndWatch(d: PageDocument<SchemaRegistry>) {
    observeDoc(d)
    d.onSymbolDocReady(onSymbolReady)
    cleanups.push(() => d.offSymbolDocReady(onSymbolReady))
  }

  for (const d of allDocsOf(deps.rootDoc)) observeAndWatch(d)

  return () => {
    for (const c of cleanups) c()
  }
}

export function createValuesObservation(deps: ObservationDeps) {
  const knownValueMaps = new Set<object>()
  const onValuesChange = valuesListener(deps, knownValueMaps)
  let cleanup: (() => void) | null = null

  function start() {
    cleanup = watchDocs(deps, knownValueMaps, onValuesChange)
  }

  function stop() {
    cleanup?.()
    cleanup = null
  }

  function clearKnownMaps() {
    knownValueMaps.clear()
  }

  return { start, stop, clearKnownMaps }
}
