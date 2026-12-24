import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import { graphicSchema, idSchema, pointSchema } from './primitives.js'
import { described, named } from './registry.js'

const nodeSelectionSchema = named(
  'NodeSelection',
  z.strictObject({ nodeIds: z.array(idSchema) }),
)

const nodeActionSchema = named(
  'NodeAction',
  z.strictObject({
    id: idSchema,
    label: z.string(),
    icon: described(
      graphicSchema.nullable(),
      'Null for an action whose icon is missing or renders anything but one svg element.',
    ),
    disabled: z.boolean(),
  }),
  "One of a component's editor actions, which node.runAction runs.",
)

const spacingKnobSchema = named(
  'SpacingKnob',
  z.strictObject({
    key: described(idSchema, 'Names the knob in knob.begin and knob.set.'),
    side: z.enum(['top', 'right', 'bottom', 'left']),
    placement: described(
      z.enum(['inside', 'outside']),
      'Inside reads as padding and grows into the node; outside reads as margin and grows away from it.',
    ),
    label: z.string(),
    min: z.number(),
    max: z.number().nullable(),
    step: described(
      z.number().positive().nullable(),
      'Values are multiples of it; null steps by whole numbers.',
    ),
    value: z.number(),
    text: described(
      z.string(),
      "The badge text for value, as the component's schema formats it.",
    ),
  }),
  "A spacing knob on one of the component's edges, bound to one of its number props.",
)

const selectedNodeSchema = named(
  'SelectedNode',
  z.strictObject({
    nodeId: idSchema,
    parentId: described(
      idSchema.nullable(),
      'The component whose slot holds the node, which selecting the parent selects; null at the document root.',
    ),
    actions: described(
      z.array(nodeActionSchema),
      "The component's editor actions in the order its schema lists them.",
    ),
    knobs: described(
      z.array(spacingKnobSchema),
      "The component's spacing knobs in the order its schema lists them.",
    ),
    symbolId: described(
      idSchema.nullable(),
      'The document of the symbol the node shows; null for a component.',
    ),
    insertsAfter: described(
      z.boolean(),
      'A component can be added after the node.',
    ),
  }),
)

export const selectionPageMessages = defineMessages({
  'selection.changed': event(
    'The selected nodes, whenever they change.',
    nodeSelectionSchema,
  ),
  'selection.node': event(
    "The one selected component's parent, editor actions and spacing knobs, whenever they change; null unless exactly one component is selected.",
    z.strictObject({ node: selectedNodeSchema.nullable() }),
  ),
})

export const selectionNativeMessages = defineMessages({
  'selection.set': event(
    'Selects nodes; the page answers with selection.changed.',
    nodeSelectionSchema,
  ),
  'selection.at': request(
    'Selects the node under a point in world coordinates, or adds it to the selection with extend, and ends inline editing outside the edited field; answers with the selection.',
    z.strictObject({ point: pointSchema, extend: z.boolean() }),
    nodeSelectionSchema,
  ),
  'selection.hover': event(
    'Highlights a node, e.g. under an outline row; null clears the highlight.',
    z.strictObject({ nodeId: idSchema.nullable() }),
  ),
})

export type NodeAction = z.infer<typeof nodeActionSchema>
export type SelectedNode = z.infer<typeof selectedNodeSchema>
export type SpacingKnob = z.infer<typeof spacingKnobSchema>
