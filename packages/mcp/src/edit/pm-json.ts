/**
 * Storage stays permissive so a schema can migrate without rewriting stored values, so nothing
 * here assumes the value already parses as a ProseMirror document.
 */
export interface JsonNode {
  type?: unknown
  attrs?: Record<string, unknown>
  content?: unknown
  marks?: unknown
}

const isJsonNode = (value: unknown): value is JsonNode =>
  typeof value === 'object' && value !== null

const jsonNodesIn = (value: unknown) =>
  Array.isArray(value) ? value.filter((entry) => isJsonNode(entry)) : []

export function walkPmJson(node: JsonNode, visit: (node: JsonNode) => void) {
  visit(node)
  for (const child of jsonNodesIn(node.content)) walkPmJson(child, visit)
  for (const mark of jsonNodesIn(node.marks)) visit(mark)
}

export function walkRichText(value: unknown, visit: (node: JsonNode) => void) {
  if (isJsonNode(value)) walkPmJson(value, visit)
}
