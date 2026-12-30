import * as z from 'zod'

import { defineMessages, event } from './catalog.js'
import { remoteActorSchema } from './presence.js'
import {
  fieldRefSchema,
  frameRectSchema,
  idSchema,
  rectSchema,
} from './primitives.js'
import { described, named } from './registry.js'
import { caretStateShape, contentLayoutSchema } from './richtext.js'

const nodeRectsShape = {
  nodeId: idSchema,
  label: z.string(),
  rects: described(
    z.array(frameRectSchema),
    'One rect per frame that renders the node.',
  ),
}

export const nodeRectsSchema = named(
  'NodeRects',
  z.strictObject({
    ...nodeRectsShape,
    isSymbol: described(
      z.boolean(),
      'The node shows a symbol, whose outline has a colour of its own.',
    ),
  }),
)

const remoteTargetSchema = named(
  'RemoteTarget',
  z.strictObject({
    ...nodeRectsShape,
    fieldPath: described(
      z.string().min(1).nullable(),
      'The richtext prop claimed, by its index path as presence.users names it; its rects cover the field instead of the node. Null claims the whole node.',
    ),
    user: remoteActorSchema,
    parallel: described(
      z.boolean(),
      'Several users claim the target; user is one of them.',
    ),
  }),
)

const textFieldSchema = named(
  'TextFieldHint',
  fieldRefSchema.extend({
    ...frameRectSchema.shape,
    press: described(
      z.enum(['holding', 'ready']).optional(),
      'How far a long press on the field got: holding, then ready, when lifting edits the field. Absent for the field under the pointer.',
    ),
  }),
  'The visible part of a richtext field that can be edited in place.',
)

const editedFieldSchema = named(
  'EditedField',
  fieldRefSchema.extend({
    frameId: idSchema,
    field: described(
      rectSchema,
      'The field, which takes touches and clicks itself while it is edited.',
    ),
    selection: described(
      rectSchema,
      'The selection, or the caret where it is empty.',
    ),
    content: contentLayoutSchema,
    ...caretStateShape,
  }),
)

const overlaySchema = z.strictObject({
  hover: nodeRectsSchema.nullable(),
  selection: z.array(nodeRectsSchema),
  remote: described(
    z.array(remoteTargetSchema),
    'What other users and their agents edit, one marker per claimed node or field as the web editor shows them: in each frame, a claim inside a narrower one of the same actor drops out.',
  ),
  textFields: described(
    z.array(textFieldSchema),
    'Fields to show as editable: the one a long press is on, else the one under the pointer while hover is on and none is edited.',
  ),
  richtext: described(
    editedFieldSchema.nullable(),
    'The field edited in place.',
  ),
})

export const overlayPageMessages = defineMessages({
  overlay: event(
    'Everything native draws over the canvas, in world coordinates, measured once per frame and sent when it changed, after the frames.layout it was measured in; scrolling and zooming change none of it.',
    overlaySchema,
  ),
})

export type Overlay = z.infer<typeof overlaySchema>
