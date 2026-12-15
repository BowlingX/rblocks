import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import {
  cameraSchema,
  idSchema,
  nodeRefSchema,
  pointSchema,
  rectSchema,
  sizeSchema,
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

const cameraReplySchema = named(
  'CameraReply',
  z.strictObject({
    camera: described(cameraSchema.nullable(), 'Null without frames.'),
  }),
)

const cameraViewSchema = named(
  'CameraView',
  z.strictObject({
    view: described(sizeSchema, 'The web view, in points.'),
  }),
)

export const canvasPageMessages = defineMessages({
  'frames.layout': event(
    'The canvas frames, whenever one moves or resizes.',
    z.strictObject({
      frames: z.array(frameLayoutSchema),
      world: described(
        rectSchema,
        'The world the page scrolls, in world coordinates; a world point p sits at p - (world.x, world.y) in the document, in CSS pixels.',
      ),
    }),
  ),
})

export const canvasNativeMessages = defineMessages({
  'camera.show': event(
    "Shows the canvas with camera, for a native that announced camera: the page transforms the world to it once the web view's page scale is pageScale, and marks its layers with generation.",
    z.strictObject({
      camera: cameraSchema,
      generation: described(
        z.number().int().nonnegative().max(1_000_000),
        "Names this camera in the marker's layer once the page's layers show it. A CSS length carries it there, exact for whole numbers of this size, so native starts over before 1,000,000.",
      ),
      pageScale: described(
        z.number().positive(),
        'The page scale of the web view the camera is for, 1 unmagnified. It magnifies the page once more, so the page divides the camera by it and the canvas keeps its place and size.',
      ),
    }),
  ),
  'camera.fit': request(
    "The camera of the web editor's Reset View in a web view of view's size: the primary frame, or every frame without one, across the width inside the insets at up to 100%, its top 24 points below the top inset for the frame labels.",
    cameraViewSchema,
    cameraReplySchema,
  ),
  'camera.reset': request(
    "The camera at 100% with the primary frame in view, in a web view of view's size.",
    cameraViewSchema,
    cameraReplySchema,
  ),
  'camera.reveal': request(
    "The nearest camera from camera that shows the node in a web view of view's size: in the primary frame, else in the nearest frame that renders it.",
    nodeRefSchema.extend({
      ...cameraViewSchema.shape,
      camera: cameraSchema,
    }),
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
    'Pauses pointer hover, e.g. while native drags a frame, or resumes it, and tells whether the pointer is over the canvas.',
    z.strictObject({
      enabled: z.boolean(),
      inside: described(
        z.boolean(),
        'False once the pointer left the canvas, which withdraws the pointer the page shares with the other users.',
      ),
    }),
  ),
})

export type ViewportPreset = z.infer<typeof viewportPresetSchema>
export type FrameLayout = z.infer<typeof frameLayoutSchema>
