import type { PageDocument } from '#cms/document/create-page-document.js'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from '#cms/document/types.js'
import { serializeWithFragments } from '#yjs/proxy/json.js'

import type { StaticDocument, StaticNode } from './types.js'

import { symbolCycleExceeded } from '../symbol-cycle.js'

export function collectSymbolRefs(nodes: StaticNode[]): string[] {
  const ids: string[] = []
  const stack: StaticNode[] = []
  for (let i = nodes.length - 1; i >= 0; i--) stack.push(nodes[i]!)
  while (stack.length > 0) {
    const node = stack.pop()!
    if (node.type === NODE_TYPE_SYMBOL_REF && node.symbolId) {
      ids.push(node.symbolId)
    }
    if (node.children) {
      for (let i = node.children.length - 1; i >= 0; i--)
        stack.push(node.children[i]!)
    }
  }
  return ids
}

export function inlineSymbols(
  nodes: StaticNode[],
  symbolMap: Map<string, StaticDocument>,
  ancestors: readonly string[] = [],
): StaticNode[] {
  return nodes.map((node) => {
    if (node.type === NODE_TYPE_SYMBOL_REF && node.symbolId) {
      const symbolId = node.symbolId
      const symbolDoc = symbolMap.get(symbolId)
      if (symbolDoc && !symbolCycleExceeded(ancestors, symbolId)) {
        return {
          ...node,
          children: inlineSymbols(symbolDoc.root, symbolMap, [
            ...ancestors,
            symbolId,
          ]),
        }
      }
      return { ...node, children: [] }
    }
    return {
      ...node,
      children: node.children
        ? inlineSymbols(node.children, symbolMap, ancestors)
        : [],
    }
  })
}

export function serializeDocument<TRegistry extends SchemaRegistry>(
  doc: PageDocument<TRegistry>,
): StaticDocument {
  return {
    root: serializeChildren(doc, 'root'),
  }
}

function serializeChildren<TRegistry extends SchemaRegistry>(
  doc: PageDocument<TRegistry>,
  parentId: string,
): StaticNode[] {
  const childIds = doc.getChildren(parentId)
  const nodes: StaticNode[] = []

  for (const childId of childIds) {
    const node = doc.getNode(childId)
    if (!node) continue

    if (node.type === NODE_TYPE_SLOT) {
      nodes.push({
        id: childId,
        type: NODE_TYPE_SLOT,
        props: {},
        slotName: node.slotName,
        children: serializeChildren(doc, childId),
      })
      continue
    }

    if (node.type === NODE_TYPE_SYMBOL_REF) {
      nodes.push({
        id: childId,
        type: NODE_TYPE_SYMBOL_REF,
        props: node.props
          ? (serializeWithFragments(node.props) as Record<string, unknown>)
          : {},
        symbolId: node.symbolId,
        children: [],
      })
      continue
    }

    const rawProps = node.props
      ? (serializeWithFragments(node.props) as Record<string, unknown>)
      : {}

    nodes.push({
      id: childId,
      type: node.type,
      props: rawProps,
      children: serializeChildren(doc, childId),
    })
  }

  return nodes
}
