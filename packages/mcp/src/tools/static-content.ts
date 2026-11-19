import type { StaticDocument, StaticNode } from '@rblocks/core/cms/static'

import * as z from 'zod'

/** The resolver answers `{ root }` or nothing; the JSON scalar types it as opaque. */
export function staticContentOf(value: unknown): StaticDocument | null {
  if (typeof value !== 'object' || value === null) return null
  const document = value as StaticDocument
  return Array.isArray(document.root) ? document : null
}

export function findStaticNode(
  nodes: readonly StaticNode[],
  id: string,
): StaticNode | null {
  for (const node of nodes) {
    if (node.id === id) return node
    const nested = findStaticNode(node.children, id)
    if (nested) return nested
  }
  return null
}

export const staticNodeFields = {
  id: z
    .string()
    .describe('The id edit_document addresses; a slot is `id:slotName`.'),
  type: z.string(),
  props: z.record(z.string(), z.unknown()),
  slotName: z.string().optional(),
  symbolId: z.string().optional(),
}

export const StaticNodeSchema: z.ZodType<StaticNode, StaticNode> = z.lazy(() =>
  z.object({ ...staticNodeFields, children: z.array(StaticNodeSchema) }),
)

export const StaticDocumentSchema = z.object({
  root: z.array(StaticNodeSchema),
})
