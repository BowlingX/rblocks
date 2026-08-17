import type * as Y from 'yjs'

import { allDocsOf } from '#cms/document/create-page-document.js'
import { eventBranchKeyIn } from '#yjs/event-branch-key.js'

import type { PageDocument, SchemaRegistry } from '../../document.js'
import type { NodeFieldIndex } from './node-field-index.js'

export function createValuesObservation(deps: {
  rootDoc: PageDocument<SchemaRegistry>
  index: NodeFieldIndex
  isDisposed: () => boolean
  onNodeEvent: (nodeId: string) => void
  scheduleFetch: (nodeId: string) => void
}) {
  const { rootDoc, index, scheduleFetch } = deps
  const knownValueMaps = new Set<object>()
  let cleanup: (() => void) | null = null

  function scheduleAddedNodes(event: Y.YEvent<Y.AbstractType<unknown>>) {
    for (const [nodeId, change] of event.changes.keys) {
      if (change.action !== 'add') continue
      if (index.getNodeExternalFields(nodeId)) scheduleFetch(nodeId)
    }
  }

  function onValuesChange(events: Y.YEvent<Y.AbstractType<unknown>>[]) {
    if (deps.isDisposed()) return

    for (const event of events) {
      if (knownValueMaps.has(event.target)) {
        scheduleAddedNodes(event)
        continue
      }
      const nodeId = eventBranchKeyIn(knownValueMaps, event.target)
      if (nodeId) {
        deps.onNodeEvent(nodeId)
      }
    }
  }

  function start() {
    const cleanups: Array<() => void> = []
    const observedMaps = new Map<object, () => void>()

    function observeDoc(d: PageDocument<SchemaRegistry>) {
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
      index.invalidateDocCache()
      for (const d of allDocsOf(rootDoc)) {
        const child = d.getSymbolPageDoc(symbolId)
        if (child) {
          observeAndWatch(child)
          scheduleFetchForDoc(child)
          break
        }
      }
    }

    function scheduleFetchForDoc(d: PageDocument<SchemaRegistry>) {
      for (const nodeId of d.getAllNodeIds()) {
        if (index.getNodeExternalFields(nodeId)) {
          scheduleFetch(nodeId)
        }
      }
    }

    function observeAndWatch(d: PageDocument<SchemaRegistry>) {
      observeDoc(d)
      d.onSymbolDocReady(onSymbolReady)
      cleanups.push(() => d.offSymbolDocReady(onSymbolReady))
    }

    for (const d of allDocsOf(rootDoc)) {
      observeAndWatch(d)
    }

    cleanup = () => {
      for (const unobserve of observedMaps.values()) {
        unobserve()
      }
      observedMaps.clear()
      for (const c of cleanups) c()
      cleanups.length = 0
    }
  }

  function stop() {
    if (cleanup) {
      cleanup()
      cleanup = null
    }
  }

  function clearKnownMaps() {
    knownValueMaps.clear()
  }

  return { start, stop, clearKnownMaps }
}
