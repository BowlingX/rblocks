import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import { idSchema, pointSchema } from './primitives.js'
import { named } from './registry.js'

const nodeSelectionSchema = named(
  'NodeSelection',
  z.strictObject({ nodeIds: z.array(idSchema) }),
)

export const selectionPageMessages = defineMessages({
  'selection.changed': event(
    'The selected nodes, whenever they change.',
    nodeSelectionSchema,
  ),
})

export const selectionNativeMessages = defineMessages({
  'selection.set': event(
    'Selects nodes; the page answers with selection.changed.',
    nodeSelectionSchema,
  ),
  'selection.at': request(
    'Selects the node under a point in web view coordinates, or adds it to the selection with extend, and ends inline editing outside the edited field; answers with the selection.',
    z.strictObject({ point: pointSchema, extend: z.boolean() }),
    nodeSelectionSchema,
  ),
  'selection.hover': event(
    'Highlights a node, e.g. under an outline row; null clears the highlight.',
    z.strictObject({ nodeId: idSchema.nullable() }),
  ),
})
