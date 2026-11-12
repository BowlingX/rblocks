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
  }),
)

export const selectionPageMessages = defineMessages({
  'selection.changed': event(
    'The selected nodes, whenever they change.',
    nodeSelectionSchema,
  ),
  'selection.node': event(
    "The one selected component's parent and editor actions, whenever they change; null unless exactly one component is selected.",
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
