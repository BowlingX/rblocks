import * as Y from 'yjs'

import { referenceKey } from '#cms/static/serialize.js'

import type { PageDocumentContext } from './page-document-context.js'

import {
  createSymbolRefNodeMap,
  nodeMapMeta,
  nodeMapType,
  symbolRefId,
} from './node-map.js'
import {
  type RelativePosition,
  deleteSubtree,
  placeRelativeTo,
} from './page-document-placement.js'
import { cloneSubtree, openNodeTree } from './remap-subtree.js'
import { type SymbolStore, referencedInRoom } from './symbol-runtime.js'
import { NODE_TYPE_SYMBOL_REF, type SchemaRegistry } from './types.js'

type Context = PageDocumentContext<SchemaRegistry>

type SymbolListener = (symbolId: string) => void

function symbolRefIdOf({ values }: Context, nodeId: string) {
  const nodeMap = values.get(nodeId)
  return nodeMap && nodeMapType(nodeMap) === NODE_TYPE_SYMBOL_REF
    ? symbolRefId(nodeMap)
    : null
}

function symbolPageDocOf(store: SymbolStore, symbolId: string) {
  const root = store.rootDoc
  if (root && symbolId === root.documentId) return root
  return store.pageDocs.get(symbolId) ?? null
}

/** Symbol docs and their page documents loaded under this room, the root document included. */
export function createSymbolStoreOps({ symbolStore }: Context) {
  const { symbols, pageDocs, readyListeners, removedListeners } = symbolStore

  return {
    getSymbolDoc(symbolId: string) {
      return symbols.get(symbolId) ?? null
    },

    getSymbolName(symbolId: string) {
      return symbols.get(symbolId)?.getMap<string>('meta').get('name') ?? null
    },

    getSymbolIds() {
      return Array.from(symbols.keys())
    },

    getSymbolPageDoc(symbolId: string) {
      return symbolPageDocOf(symbolStore, symbolId)
    },

    getAllSymbolPageDocs() {
      return pageDocs
    },

    symbolDocs() {
      return [...pageDocs.values()]
    },

    onSymbolDocReady(callback: SymbolListener) {
      readyListeners.add(callback)
    },

    offSymbolDocReady(callback: SymbolListener) {
      readyListeners.delete(callback)
    },

    onSymbolRemoved(callback: SymbolListener) {
      removedListeners.add(callback)
    },

    offSymbolRemoved(callback: SymbolListener) {
      removedListeners.delete(callback)
    },
  }
}

function addSymbolRef(
  ctx: Context,
  parentId: string,
  symbolId: string,
  name?: string,
) {
  const { ydoc, tree, values, symbols, slotRules, selfDocumentId } = ctx
  return ydoc.transact(() => {
    if (symbolId === selfDocumentId) {
      throw new Error('Cannot reference a symbol within itself')
    }
    slotRules.validateAllowedType(parentId, NODE_TYPE_SYMBOL_REF)
    const nodeId = tree.generateNodeKey()
    tree.createNode(parentId, nodeId, null)
    if (!symbols.has(symbolId)) {
      symbols.set(symbolId, new Y.Doc({ guid: symbolId }))
    }
    const nodeMap = createSymbolRefNodeMap(symbolId)
    values.set(nodeId, nodeMap)
    if (name) nodeMapMeta(nodeMap).set('name', name)
    return nodeId
  })
}

export function createSymbolRefOps(ctx: Context) {
  const { ydoc, symbols, references, symbolStore } = ctx

  return {
    isSymbolRef(nodeId: string) {
      const nodeMap = ctx.values.get(nodeId)
      return nodeMap ? nodeMapType(nodeMap) === NODE_TYPE_SYMBOL_REF : false
    },

    getSymbolRefId(nodeId: string) {
      return symbolRefIdOf(ctx, nodeId)
    },

    addSymbolRef(parentId: string, symbolId: string, name?: string) {
      return addSymbolRef(ctx, parentId, symbolId, name)
    },

    addSymbolRefRelativeTo(
      targetId: string,
      position: RelativePosition,
      symbolId: string,
      name?: string,
      slotName?: string,
    ) {
      return placeRelativeTo(ctx, targetId, position, slotName, (parentId) =>
        addSymbolRef(ctx, parentId, symbolId, name),
      )
    },

    removeSymbolRefs(symbolId: string) {
      const key = referenceKey('symbol', symbolId)
      return ydoc.transact(() => {
        const targets = references.scan(key)
        for (const nodeId of targets) deleteSubtree(ctx, nodeId)
        if (symbols.has(symbolId) && !referencedInRoom(symbolStore, key)) {
          symbols.delete(symbolId)
        }
        return targets
      })
    },
  }
}

function requireSymbolRefId({ values }: Context, refNodeId: string) {
  const refNodeMap = values.get(refNodeId)
  if (!refNodeMap) throw new Error(`Node "${refNodeId}" not found`)
  if (nodeMapType(refNodeMap) !== NODE_TYPE_SYMBOL_REF) {
    throw new Error(`Node "${refNodeId}" is not a symbol reference`)
  }
  const symId = symbolRefId(refNodeMap)
  if (!symId) throw new Error(`Node "${refNodeId}" has no symbolId`)
  return symId
}

function cloneSymbolContent(ctx: Context, refNodeId: string) {
  const { tree, nodes, symbols, slotRules, placement } = ctx
  const symId = requireSymbolRefId(ctx, refNodeId)
  const symbolYdoc = symbols.get(symId)
  if (!symbolYdoc) throw new Error(`Symbol "${symId}" not found`)
  const symbol = openNodeTree(symbolYdoc)

  const position = placement.captureNodePosition(refNodeId)
  if (!position) throw new Error(`Node "${refNodeId}" has no parent`)

  const rootChildren = symbol.tree.getNodeChildrenFromKey('root')
  if (rootChildren.length === 0) {
    throw new Error(`Symbol "${symId}" has no content`)
  }
  for (const childId of rootChildren) {
    const childMap = symbol.values.get(childId)
    if (childMap) {
      slotRules.validateAllowedType(position.parentId, nodeMapType(childMap))
    }
  }

  deleteSubtree(ctx, refNodeId)

  const newNodeIds: string[] = []
  for (const childId of rootChildren) {
    const newId = cloneSubtree(symbol, childId, nodes, position.parentId)
    const previousId = newNodeIds.at(-1)
    if (previousId) tree.setNodeAfter(newId, previousId)
    else placement.restoreNodePosition(newId, position)
    newNodeIds.push(newId)
  }
  return newNodeIds
}

export function createSymbolUnlinkOps(ctx: Context) {
  const { ydoc, tree, slotRules, symbolStore } = ctx

  return {
    unlinkSymbol(refNodeId: string) {
      return ydoc.transact(() => cloneSymbolContent(ctx, refNodeId))
    },

    /**
     * Whether `unlinkSymbol` would succeed: the referenced symbol is loaded,
     * has content, and every root child type is allowed at the ref's parent.
     */
    canUnlinkSymbol(refNodeId: string) {
      const symId = symbolRefIdOf(ctx, refNodeId)
      const parentId = tree.getNodeParentFromKey(refNodeId)
      const symbolPageDoc = symId ? symbolPageDocOf(symbolStore, symId) : null
      if (!parentId || !symbolPageDoc) return false
      const childIds = symbolPageDoc.getChildren('root')
      return (
        childIds.length > 0 &&
        childIds.every((childId) => {
          const childType = symbolPageDoc.getNodeType(childId)
          return (
            childType !== null &&
            slotRules.isChildTypeAllowed(parentId, childType)
          )
        })
      )
    },
  }
}
