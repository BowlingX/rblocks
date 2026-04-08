import { NODE_TYPE_SLOT, type PageDocument, type SchemaRegistry } from '#cms'
import { serializeWithFragments } from '#yjs'
import type { StaticDocument, StaticNode } from './types'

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
