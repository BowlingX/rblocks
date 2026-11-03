import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { outlineLabelKey } from '@rblocks/core/cms/document.js'

type Doc = PageDocument<SchemaRegistry>

function labelOf(doc: Doc, nodeId: string) {
  const type = doc.getNodeType(nodeId) ?? ''
  return JSON.stringify(outlineLabelKey(doc, nodeId, { type }))
}

/** Runs `onChange` when the tree changes or the label of a node in it does, e.g. on a rename; returns the function that stops. */
export function observeOutline(doc: Doc, onChange: () => void) {
  const { tree } = doc
  const observed = new Map<string, () => void>()
  const watch = (nodeId: string) => {
    let label = labelOf(doc, nodeId)
    const changed = () => {
      const next = labelOf(doc, nodeId)
      if (next === label) return
      label = next
      onChange()
    }
    tree.observeNode(nodeId, changed)
    observed.set(nodeId, changed)
  }
  const follow = () => {
    const live = new Set(tree.getAllDescendants(tree.getRootId()))
    for (const [nodeId, changed] of observed) {
      if (live.has(nodeId)) continue
      tree.unobserveNode(nodeId, changed)
      observed.delete(nodeId)
    }
    for (const nodeId of live) {
      if (!observed.has(nodeId)) watch(nodeId)
    }
  }
  const onStructure = () => {
    follow()
    onChange()
  }
  tree.observe(onStructure)
  follow()
  return () => {
    tree.unobserve(onStructure)
    for (const [nodeId, changed] of observed) {
      tree.unobserveNode(nodeId, changed)
    }
    observed.clear()
  }
}
