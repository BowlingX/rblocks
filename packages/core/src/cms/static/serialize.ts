import type { PageDocument } from '#cms/document/create-page-document.js'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from '#cms/document/types.js'
import { ASSET_NODE_NAME } from '#tiptap/extensions/asset-attrs.js'
import { serializeWithFragments } from '#yjs/proxy/json.js'

import type { StaticDocument, StaticNode } from './types.js'

import { isReferenceMarker } from '../reference-marker.js'
import { MAX_EXPANDED_NODES, symbolCycleExceeded } from '../symbol-cycle.js'

export const REFERENCE_KINDS = ['symbol', 'asset', 'link', 'item'] as const
export type ReferenceKind = (typeof REFERENCE_KINDS)[number]

const MARKER_KINDS = Object.entries({
  $asset: 'asset',
  $link: 'link',
  $item: 'item',
} satisfies Record<string, ReferenceKind>)

export function referenceKey(kind: ReferenceKind, id: string) {
  return `${kind}:${id}`
}

export function collectMarkerKeys(value: unknown, out: Set<string>) {
  if (typeof value !== 'object' || value === null) return
  for (const [marker, kind] of MARKER_KINDS) {
    if (isReferenceMarker(value, marker)) {
      out.add(referenceKey(kind, value.id))
      return
    }
  }
  const { type, attrs } = value as { type?: unknown; attrs?: { id?: unknown } }
  if (type === ASSET_NODE_NAME && typeof attrs?.id === 'string') {
    out.add(referenceKey('asset', attrs.id))
  }
  for (const child of Object.values(value)) collectMarkerKeys(child, out)
}

export function collectSymbolRefs(nodes: StaticNode[]): string[] {
  const ids: string[] = []
  const stack = nodes.toReversed()
  while (stack.length > 0) {
    const node = stack.pop()!
    if (node.type === NODE_TYPE_SYMBOL_REF && node.symbolId) {
      ids.push(node.symbolId)
    }
    if (node.children) stack.push(...node.children.toReversed())
  }
  return ids
}

/** Copies share their props, so a page stays small in storage while its expansion does not. */
const MAX_INLINED_PROPS_BYTES = 16 * 1024 * 1024

const propsSizes = new WeakMap<object, number>()

function propsSize(props: object) {
  let size = propsSizes.get(props)
  if (size === undefined) {
    size = JSON.stringify(props).length
    propsSizes.set(props, size)
  }
  return size
}

function expansionBudget() {
  let nodes = MAX_EXPANDED_NODES
  let bytes = MAX_INLINED_PROPS_BYTES
  return (node: StaticNode) => {
    nodes -= 1
    bytes -= propsSize(node.props)
    if (nodes < 0 || bytes < 0) {
      throw new Error(
        `The page expands to more than ${MAX_EXPANDED_NODES} nodes or ${MAX_INLINED_PROPS_BYTES} bytes of props through its symbols`,
      )
    }
  }
}

export function inlineSymbols(
  nodes: StaticNode[],
  symbolMap: Map<string, StaticDocument>,
) {
  const charge = expansionBudget()
  const inline = (
    level: StaticNode[],
    ancestors: readonly string[],
  ): StaticNode[] =>
    level.map((node) => {
      charge(node)
      if (node.type === NODE_TYPE_SYMBOL_REF && node.symbolId) {
        const symbolDoc = symbolMap.get(node.symbolId)
        if (symbolDoc && !symbolCycleExceeded(ancestors, node.symbolId)) {
          return {
            ...node,
            children: inline(symbolDoc.root, [...ancestors, node.symbolId]),
          }
        }
        return { ...node, children: [] }
      }
      return {
        ...node,
        children: node.children ? inline(node.children, ancestors) : [],
      }
    })
  return inline(nodes, [])
}

export function serializeDocument<TRegistry extends SchemaRegistry>(
  doc: PageDocument<TRegistry>,
): StaticDocument {
  return {
    root: serializeChildren(doc, 'root'),
  }
}

export function serializeMetaFields<TRegistry extends SchemaRegistry>(
  doc: PageDocument<TRegistry>,
) {
  if (!doc.getMetaFields()) return null
  return serializeWithFragments(doc.getMetaFieldsProxy()) as Record<
    string,
    unknown
  >
}

/** A node with its subtree; null for an id the document does not hold. */
export function serializeNode<TRegistry extends SchemaRegistry>(
  doc: PageDocument<TRegistry>,
  nodeId: string,
): StaticNode | null {
  const node = doc.getNode(nodeId)
  if (!node) return null

  if (node.type === NODE_TYPE_SLOT) {
    return {
      id: nodeId,
      type: NODE_TYPE_SLOT,
      props: {},
      slotName: node.slotName,
      children: serializeChildren(doc, nodeId),
    }
  }

  const props = node.props
    ? (serializeWithFragments(node.props) as Record<string, unknown>)
    : {}

  if (node.type === NODE_TYPE_SYMBOL_REF) {
    return {
      id: nodeId,
      type: NODE_TYPE_SYMBOL_REF,
      props,
      symbolId: node.symbolId,
      children: [],
    }
  }

  return {
    id: nodeId,
    type: node.type,
    props,
    children: serializeChildren(doc, nodeId),
  }
}

function serializeChildren<TRegistry extends SchemaRegistry>(
  doc: PageDocument<TRegistry>,
  parentId: string,
): StaticNode[] {
  return doc
    .getChildren(parentId)
    .flatMap((childId) => serializeNode(doc, childId) ?? [])
}
