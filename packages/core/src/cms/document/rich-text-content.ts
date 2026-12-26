import * as Y from 'yjs'

import { yValueToJSON } from '#yjs/proxy/json.js'

/** Rich text as plain data with the marks and attributes that its `toJSON` flattens to strings; null for anything else. */
export function richTextContent(node: unknown): unknown {
  if (node instanceof Y.XmlText) {
    const ops: { insert: unknown; attributes?: unknown }[] = node.toDelta()
    return ops.map(({ insert, attributes }) => ({
      insert: yValueToJSON(insert, richTextContent),
      attributes,
    }))
  }
  if (!(node instanceof Y.XmlFragment)) return null
  const content = node.toArray().map((child) => richTextContent(child))
  return node instanceof Y.XmlElement
    ? { type: node.nodeName, attrs: node.getAttributes(), content }
    : content
}
