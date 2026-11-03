import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import {
  emptySchema,
  graphicSchema,
  idSchema,
  nodeRefSchema,
  nonNegativeIntSchema,
  relativePositionSchema,
} from './primitives.js'
import { described, named } from './registry.js'

const labelKeySchema = named(
  'OutlineLabelKey',
  z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('text'), text: z.string() }),
    z.strictObject({ kind: z.literal('slot'), slotName: z.string() }),
    z.strictObject({ kind: z.literal('symbol') }),
  ]),
  'A label before localization: final text, or a slot or symbol placeholder.',
)

export const outlineRowSchema = named(
  'OutlineRow',
  z.strictObject({
    id: idSchema,
    parentId: described(
      idSchema.nullable(),
      'The parent row; the document root for top-level nodes.',
    ),
    kind: described(
      z.enum(['component', 'slot']),
      'Components can be selected, renamed and dragged; slots only hold them.',
    ),
    labelKey: labelKeySchema,
    order: described(
      nonNegativeIntSchema,
      "The position among the parent's children.",
    ),
    canHaveChildren: z.boolean(),
    label: described(z.string(), 'The label, localized by the page.'),
    icon: described(
      z.string().min(1),
      'The key of the icon, whose graphic arrives once in outline.icons; none shows while native has no graphic for it.',
    ),
  }),
  'A node below the document root.',
)

export const outlineDropTargetSchema = named(
  'OutlineDropTarget',
  z.strictObject({ targetId: idSchema, position: relativePositionSchema }),
  'A row position; inside a component drops into its first slot.',
)

const nodeIdsSchema = z.array(idSchema).min(1)

export const outlinePageMessages = defineMessages({
  'outline.snapshot': event(
    'Every node below the document root, depth first in document order, whenever the tree or a label changes.',
    z.strictObject({ rows: z.array(outlineRowSchema) }),
  ),
  'outline.icons': event(
    'The graphics of row icons native has not received yet, by the key rows refer to them with; an icon that is no svg never arrives.',
    z.strictObject({ icons: z.record(z.string(), graphicSchema) }),
  ),
  'outline.reveal': event(
    'Asks native to scroll its outline to a node, expanding its ancestors.',
    nodeRefSchema,
  ),
})

export const outlineNativeMessages = defineMessages({
  'outline.dropTargets': request(
    'Every target that accepts all the nodes at once, outside their own subtrees, for native to check a drag against; empty when one of them cannot move.',
    z.strictObject({ nodeIds: nodeIdsSchema }),
    z.strictObject({ targets: z.array(outlineDropTargetSchema) }),
  ),
  'outline.move': request(
    'Moves the nodes to a target from outline.dropTargets, with undo capture.',
    z.strictObject({ nodeIds: nodeIdsSchema, target: outlineDropTargetSchema }),
    emptySchema,
  ),
  'outline.rename': request(
    'Names a component node.',
    z.strictObject({ nodeId: idSchema, name: z.string() }),
    emptySchema,
  ),
})

export type OutlineRow = z.infer<typeof outlineRowSchema>
export type OutlineDropTarget = z.infer<typeof outlineDropTargetSchema>
