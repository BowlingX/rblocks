import * as Y from 'yjs'

import type { PageDocumentContext } from './page-document-context.js'

import { createSymbolRefNodeMap, nodeMapMeta, nodeMapType } from './node-map.js'
import { deleteSubtree, isTypeDroppable } from './page-document-placement.js'
import { writeSubtreeDoc } from './remap-subtree.js'
import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from './types.js'

export interface PreparedSymbol {
  symbolId: string
  symbolDoc: Y.Doc
}

type Context = PageDocumentContext<SchemaRegistry>

function isSymbolSourceType(type: string) {
  return type !== NODE_TYPE_SLOT && type !== NODE_TYPE_SYMBOL_REF
}

function prepareSymbol({ tree, values, slotRules }: Context, nodeId: string) {
  const nodeMap = values.get(nodeId)
  if (!nodeMap) throw new Error(`Node "${nodeId}" not found`)
  const type = nodeMapType(nodeMap)
  if (!isSymbolSourceType(type)) {
    throw new Error(`Cannot create symbol from "${type}" node`)
  }

  const parentId = tree.getNodeParentFromKey(nodeId)
  if (parentId) slotRules.validateAllowedType(parentId, NODE_TYPE_SYMBOL_REF)

  const symbolDoc = new Y.Doc({ guid: crypto.randomUUID() })
  writeSubtreeDoc(symbolDoc, { tree, values }, nodeId)

  return { symbolId: symbolDoc.guid, symbolDoc }
}

function commitSymbol(
  ctx: Context,
  nodeId: string,
  prepared: PreparedSymbol,
  name?: string,
) {
  const { ydoc, tree, values, symbols, placement, slotRules } = ctx
  return ydoc.transact(() => {
    if (!values.has(nodeId)) return null
    const position = placement.captureNodePosition(nodeId)
    if (!position) return null

    slotRules.validateAllowedType(position.parentId, NODE_TYPE_SYMBOL_REF)

    symbols.set(prepared.symbolId, prepared.symbolDoc)
    deleteSubtree(ctx, nodeId)

    const refNodeId = tree.generateNodeKey()
    tree.createNode(position.parentId, refNodeId, null)
    const refNodeMap = createSymbolRefNodeMap(prepared.symbolId)
    values.set(refNodeId, refNodeMap)
    if (name) nodeMapMeta(refNodeMap).set('name', name)

    placement.restoreNodePosition(refNodeId, position)

    return refNodeId
  })
}

export function createSymbolFromNodeOps(ctx: Context) {
  return {
    prepareSymbolFromNode(nodeId: string) {
      return prepareSymbol(ctx, nodeId)
    },

    commitPreparedSymbol(
      nodeId: string,
      prepared: PreparedSymbol,
      name?: string,
    ) {
      return commitSymbol(ctx, nodeId, prepared, name)
    },

    createSymbolFromNode(nodeId: string) {
      const prepared = prepareSymbol(ctx, nodeId)
      const refNodeId = commitSymbol(ctx, nodeId, prepared)
      if (refNodeId === null) {
        throw new Error(`Node "${nodeId}" has no parent`)
      }
      return { ...prepared, refNodeId }
    },

    canCreateSymbolFromNode(nodeId: string) {
      const nodeMap = ctx.values.get(nodeId)
      return nodeMap
        ? isSymbolSourceType(nodeMapType(nodeMap)) &&
            isTypeDroppable(ctx, NODE_TYPE_SYMBOL_REF, nodeId, 'before')
        : false
    },
  }
}
