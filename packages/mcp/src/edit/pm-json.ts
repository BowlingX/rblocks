/**
 * The loose shape richtext is inspected with — storage stays permissive so a
 * schema can migrate without rewriting stored values, so nothing here assumes
 * the value already parses as a ProseMirror document.
 */
export interface JsonNode {
  type?: unknown
  attrs?: Record<string, unknown>
  content?: unknown
  marks?: unknown
}

/** Visits a richtext value depth-first, marks included. */
export function walkPmJson(node: JsonNode, visit: (node: JsonNode) => void) {
  visit(node)
  if (Array.isArray(node.content)) {
    for (const child of node.content) walkPmJson(child as JsonNode, visit)
  }
  if (Array.isArray(node.marks)) {
    for (const mark of node.marks) visit(mark as JsonNode)
  }
}

/** `walkPmJson` over an unknown value, which is how every stored richtext arrives. */
export function walkRichText(value: unknown, visit: (node: JsonNode) => void) {
  if (typeof value !== 'object' || value === null) return
  walkPmJson(value as JsonNode, visit)
}
