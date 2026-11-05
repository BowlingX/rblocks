import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import {
  cameraSchema,
  emptySchema,
  idSchema,
  nodeRefSchema,
  nonNegativeIntSchema,
  pointSchema,
  rectSchema,
} from './primitives.js'
import { described, named } from './registry.js'

/** The viewport presets, widest first. */
export const VIEWPORT_PRESET_IDS = ['desktop', 'tablet', 'mobile'] as const

const presetIdSchema = z.enum(VIEWPORT_PRESET_IDS)
const viewportSize = z.number().int().positive()

export const viewportPresetSchema = named(
  'ViewportPreset',
  z.strictObject({
    viewport: presetIdSchema,
    width: viewportSize,
    height: viewportSize,
  }),
  'A viewport preset and the size of the viewport it stands for, in CSS pixels.',
)

export const frameRoleSchema = named(
  'FrameRole',
  z.enum(['primary', 'secondary']),
)

const frameLayoutSchema = named(
  'FrameLayout',
  z.strictObject({
    frameId: idSchema,
    role: frameRoleSchema,
    viewport: presetIdSchema,
    rect: described(
      rectSchema,
      "At the frame's origin, which frames.move sets, and as large as the viewport its document renders in, the frame's border left out.",
    ),
  }),
  'A canvas frame and its rect in world coordinates.',
)

export const cameraSeqSchema = named(
  'CameraSeq',
  nonNegativeIntSchema,
  'Orders camera.set messages; the page reports the last one it applied.',
)

const cameraReplySchema = named(
  'CameraReply',
  z.strictObject({ camera: cameraSchema }),
)

export const canvasPageMessages = defineMessages({
  'frames.layout': event(
    'The canvas frames, whenever one moves or resizes.',
    z.strictObject({ frames: z.array(frameLayoutSchema) }),
  ),
})

export const canvasNativeMessages = defineMessages({
  'camera.set': event(
    'Applies the native camera; the page reports seq back as overlay.cameraSeq once it measured with it.',
    z.strictObject({
      camera: cameraSchema,
      seq: cameraSeqSchema,
    }),
  ),
  'camera.fit': request(
    "The camera of the web editor's Reset View: the primary frame, or every frame without one, across the width inside the insets at up to 100%, its top 24 points below the top inset for the frame labels. Native applies camera answers with camera.set, animated or not.",
    emptySchema,
    cameraReplySchema,
  ),
  'camera.reset': request(
    'The camera at 100% with the primary frame in view.',
    emptySchema,
    cameraReplySchema,
  ),
  'camera.reveal': request(
    'The nearest camera that shows the node.',
    nodeRefSchema,
    z.strictObject({
      camera: described(
        cameraSchema.nullable(),
        'Null when no frame renders the node.',
      ),
    }),
  ),
  'frames.move': event(
    'Moves a frame to an origin in world coordinates, e.g. while native drags it.',
    z.strictObject({ frameId: idSchema, origin: pointSchema }),
  ),
  'pointer.hover': event(
    'Pauses pointer hover, e.g. while native drags a frame, or resumes it.',
    z.strictObject({ enabled: z.boolean() }),
  ),
})

export type ViewportPreset = z.infer<typeof viewportPresetSchema>
export type FrameLayout = z.infer<typeof frameLayoutSchema>
