import * as z from 'zod'

import { cameraSeqSchema } from './canvas.js'
import { defineMessages, event } from './catalog.js'
import { remoteUserSchema } from './presence.js'
import {
  cameraSchema,
  fieldRefSchema,
  frameRectSchema,
  idSchema,
  rectSchema,
} from './primitives.js'
import { described, named } from './registry.js'

const nodeRectsSchema = named(
  'NodeRects',
  z.strictObject({
    nodeId: idSchema,
    label: z.string(),
    rects: described(
      z.array(frameRectSchema),
      'One rect per frame that renders the node.',
    ),
  }),
)

const remoteTargetSchema = named(
  'RemoteTarget',
  nodeRectsSchema.extend({
    fieldPath: described(
      z.string().min(1).nullable(),
      'The richtext prop claimed, as presence.users names it; its rects cover the field instead of the node. Null claims the whole node.',
    ),
  }),
)

const textFieldSchema = named(
  'TextFieldHint',
  fieldRefSchema.extend(frameRectSchema.shape),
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
  }),
)

const overlaySchema = z.strictObject({
  camera: described(cameraSchema, 'The camera the page measured with.'),
  cameraSeq: described(
    cameraSeqSchema.nullable(),
    'The seq of the last camera.set the page applied; null before the first.',
  ),
  hover: nodeRectsSchema.nullable(),
  selection: z.array(nodeRectsSchema),
  remote: described(
    z.array(
      z.strictObject({
        user: remoteUserSchema,
        targets: z.array(remoteTargetSchema),
      }),
    ),
    'What other users and their agents edit, per user and actor.',
  ),
  textFields: described(
    z.array(textFieldSchema),
    'Fields to show as editable: the one under the pointer, or with touch every one in view; none while a field is edited.',
  ),
  richtext: described(
    editedFieldSchema.nullable(),
    'The field edited in place.',
  ),
})

export const overlayPageMessages = defineMessages({
  overlay: event(
    'Everything native draws over the canvas, measured once per frame in web view coordinates and sent when it changed.',
    overlaySchema,
  ),
})

export type Overlay = z.infer<typeof overlaySchema>
