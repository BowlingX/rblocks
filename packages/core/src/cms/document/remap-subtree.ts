import type * as Y from 'yjs'

import { isEqual } from 'es-toolkit'

import { Ytree, makeYDoc } from '#yjs'
import { yValueToJSON } from '#yjs/proxy/json.js'

import {
  type NodeMap,
  type NodeTree,
  type NodeValues,
  nodeMapSlotName,
  nodeMapType,
} from './node-map.js'
import { richTextContent } from './rich-text-content.js'
import { NODE_TYPE_SLOT } from './types.js'

interface NodeSource {
  tree: NodeTree
  values: NodeValues
}

/** The node tree and values stored in a document's Y.Doc. */
export function openNodeTree(ydoc: Y.Doc) {
  const values = ydoc.getMap<NodeMap | null>('values')
  const tree: NodeTree = new Ytree(
    ydoc.getMap<Y.Map<string>>('structure'),
    values,
  )
  return { tree, values, [Symbol.dispose]: () => tree.destroy() }
}

/** Copies `nodeId` with its descendants under `parentId` of `target`, returning the copy's new id. */
export function cloneSubtree(
  source: NodeSource,
  nodeId: string,
  target: NodeSource,
  parentId: string,
) {
  const newId = target.tree.generateNodeKey()
  target.tree.createNode(parentId, newId, null)
  remapSubtreeIds(
    source.tree,
    source.values,
    nodeId,
    target.tree,
    target.values,
    newId,
  )
  return newId
}

/** Writes a copy of `nodeId` as the only top-level node of the empty `ydoc`. */
export function writeSubtreeDoc(
  ydoc: Y.Doc,
  source: NodeSource,
  nodeId: string,
) {
  using target = openNodeTree(ydoc)
  ydoc.transact(() => cloneSubtree(source, nodeId, target, 'root'))
}

/** What a {@link writeSubtreeDoc} copy holds, without the ids, which differ in every copy. */
function copiedContent(ydoc: Y.Doc) {
  using copy = openNodeTree(ydoc)
  const { tree, values } = copy
  const ids = tree.getAllDescendants('root')
  return ids.map((id) => ({
    parent: ids.indexOf(tree.getNodeParentFromKey(id)!),
    value: yValueToJSON(values.get(id), richTextContent),
  }))
}

/** Whether `ydoc`, a {@link writeSubtreeDoc} copy of `nodeId`, still holds what the node does. */
export function isSubtreeDocCurrent(
  ydoc: Y.Doc,
  source: NodeSource,
  nodeId: string,
) {
  using current = makeYDoc()
  writeSubtreeDoc(current, source, nodeId)
  return isEqual(copiedContent(ydoc), copiedContent(current))
}

/** Replaces what `ydoc` holds with a copy of `nodeId`, as a further change of the same document. */
export function rewriteSubtreeDoc(
  ydoc: Y.Doc,
  source: NodeSource,
  nodeId: string,
) {
  using copy = openNodeTree(ydoc)
  const { tree } = copy
  ydoc.transact(() => {
    for (const copyId of tree.getNodeChildrenFromKey('root')) {
      tree.deleteNodeAndDescendants(copyId)
    }
    cloneSubtree(source, nodeId, copy, 'root')
  })
}

export function remapSubtreeIds(
  sourceTree: NodeTree,
  sourceValues: NodeValues,
  nodeId: string,
  targetTree: NodeTree,
  targetValues: NodeValues,
  rootMapping: string,
) {
  const idMapping = new Map<string, string>([[nodeId, rootMapping]])

  const rootValue = sourceValues.get(nodeId)
  if (rootValue) {
    targetValues.set(rootMapping, rootValue.clone())
  }

  for (const descId of sourceTree.getAllDescendants(nodeId)) {
    const descValue = sourceValues.get(descId)
    if (!descValue) continue

    const descType = nodeMapType(descValue)

    let newId: string
    if (descType === NODE_TYPE_SLOT) {
      const slotName = nodeMapSlotName(descValue)!
      const ownerOldId = descId.slice(0, descId.lastIndexOf(':'))
      const ownerNewId = idMapping.get(ownerOldId)
      if (!ownerNewId) continue
      newId = `${ownerNewId}:${slotName}`
    } else {
      newId = targetTree.generateNodeKey()
    }
    idMapping.set(descId, newId)

    const oldParentId = sourceTree.getNodeParentFromKey(descId)
    if (!oldParentId) continue
    const newParentId = idMapping.get(oldParentId)
    if (!newParentId) continue

    targetTree.createNode(newParentId, newId, null)
    targetValues.set(newId, descValue.clone())
  }

  return idMapping
}
