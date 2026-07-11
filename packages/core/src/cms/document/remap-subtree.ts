import {
  type NodeTree,
  type NodeValues,
  nodeMapSlotName,
  nodeMapType,
} from './node-map.js'
import { NODE_TYPE_SLOT } from './types.js'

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
