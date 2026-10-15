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
import { symbolCycleExceeded } from '../symbol-cycle.js'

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

/** Far above any real page; symbols that reference each other many times over grow exponentially. */
const MAX_INLINED_NODES = 50_000

function inlineWithin(
  nodes: StaticNode[],
  symbolMap: Map<string, StaticDocument>,
  ancestors: readonly string[],
  budget: { nodes: number },
): StaticNode[] {
  return nodes.map((node) => {
    if (--budget.nodes < 0) {
      throw new Error(
        `The page expands to more than ${MAX_INLINED_NODES} nodes through its symbols`,
      )
    }
    if (node.type === NODE_TYPE_SYMBOL_REF && node.symbolId) {
      const symbolId = node.symbolId
      const symbolDoc = symbolMap.get(symbolId)
      if (symbolDoc && !symbolCycleExceeded(ancestors, symbolId)) {
        return {
          ...node,
          children: inlineWithin(
            symbolDoc.root,
            symbolMap,
            [...ancestors, symbolId],
            budget,
          ),
        }
      }
      return { ...node, children: [] }
    }
    return {
      ...node,
      children: node.children
        ? inlineWithin(node.children, symbolMap, ancestors, budget)
        : [],
    }
  })
}

export function inlineSymbols(
  nodes: StaticNode[],
  symbolMap: Map<string, StaticDocument>,
) {
  return inlineWithin(nodes, symbolMap, [], { nodes: MAX_INLINED_NODES })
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
