import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

/** Runs `onChange` when the tree or any node in it changes, e.g. on a rename; returns the function that stops. */
export function observeOutline(
  doc: PageDocument<SchemaRegistry>,
  onChange: () => void,
) {
  const { tree } = doc
  const observed = new Set<string>()
  const follow = () => {
    const live = new Set(tree.getAllDescendants(tree.getRootId()))
    for (const nodeId of observed) {
      if (live.has(nodeId)) continue
      tree.unobserveNode(nodeId, onChange)
      observed.delete(nodeId)
    }
    for (const nodeId of live) {
      if (observed.has(nodeId)) continue
      tree.observeNode(nodeId, onChange)
      observed.add(nodeId)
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
    for (const nodeId of observed) tree.unobserveNode(nodeId, onChange)
    observed.clear()
  }
}
