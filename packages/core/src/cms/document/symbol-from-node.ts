import * as Y from 'yjs'

import { Ytree } from '#yjs'

import type { NodePlacement } from './node-placement.js'
import type { SlotRules } from './slot-rules.js'

import {
  type NodeMap,
  type NodeTree,
  type NodeValues,
  createSymbolRefNodeMap,
  nodeMapMeta,
  nodeMapType,
} from './node-map.js'
import { remapSubtreeIds } from './remap-subtree.js'
import { NODE_TYPE_SLOT, NODE_TYPE_SYMBOL_REF } from './types.js'

export interface PreparedSymbol {
  symbolId: string
  symbolDoc: Y.Doc
}

interface SymbolFromNodeDeps {
  ydoc: Y.Doc
  tree: NodeTree
  values: NodeValues
  symbols: Y.Map<Y.Doc>
  placement: NodePlacement
  deleteNode: (nodeId: string) => void
  validateAllowedType: SlotRules['validateAllowedType']
}

export function createSymbolFromNodeOps({
  ydoc,
  tree,
  values,
  symbols,
  placement,
  deleteNode,
  validateAllowedType,
}: SymbolFromNodeDeps) {
  function prepare(nodeId: string) {
    const nodeMap = values.get(nodeId)
    if (!nodeMap) throw new Error(`Node "${nodeId}" not found`)
    const type = nodeMapType(nodeMap)
    if (type === NODE_TYPE_SLOT || type === NODE_TYPE_SYMBOL_REF) {
      throw new Error(`Cannot create symbol from "${type}" node`)
    }

    const parentId = tree.getNodeParentFromKey(nodeId)
    if (parentId) validateAllowedType(parentId, NODE_TYPE_SYMBOL_REF)

    const symbolDoc = new Y.Doc({ guid: crypto.randomUUID() })
    const symbolStructure = symbolDoc.getMap<Y.Map<string>>('structure')
    const symbolValues = symbolDoc.getMap<NodeMap | null>('values')
    const symbolTree = new Ytree(symbolStructure, symbolValues)

    symbolDoc.transact(() => {
      const symbolNodeId = symbolTree.generateNodeKey()
      symbolTree.createNode('root', symbolNodeId, null)
      remapSubtreeIds(
        tree,
        values,
        nodeId,
        symbolTree,
        symbolValues,
        symbolNodeId,
      )
    })

    return { symbolId: symbolDoc.guid, symbolDoc }
  }

  function commit(nodeId: string, prepared: PreparedSymbol, name?: string) {
    return ydoc.transact(() => {
      if (!values.has(nodeId)) return null
      const position = placement.captureNodePosition(nodeId)
      if (!position) return null

      validateAllowedType(position.parentId, NODE_TYPE_SYMBOL_REF)

      symbols.set(prepared.symbolId, prepared.symbolDoc)
      deleteNode(nodeId)

      const refNodeId = tree.generateNodeKey()
      tree.createNode(position.parentId, refNodeId, null)
      const refNodeMap = createSymbolRefNodeMap(prepared.symbolId)
      values.set(refNodeId, refNodeMap)
      if (name) nodeMapMeta(refNodeMap).set('name', name)

      placement.restoreNodePosition(refNodeId, position)

      return refNodeId
    })
  }

  return { prepare, commit }
}
