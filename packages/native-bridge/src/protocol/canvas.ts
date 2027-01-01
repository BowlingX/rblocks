import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import {
  cameraSchema,
  idSchema,
  nodeRefSchema,
  nonNegativeIntSchema,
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

export const MIN_FRAME_WIDTH = 240
export const MAX_FRAME_WIDTH = 3840

const MAX_FRAMES = 3

const frameWidthSchema = described(
  z.number().int().min(MIN_FRAME_WIDTH).max(MAX_FRAME_WIDTH),
  'The width the page renders at in the frame, in CSS pixels.',
)

const frameSizeSchema = named(
  'FrameSize',
  z.strictObject({ frameId: idSchema, width: frameWidthSchema }),
  'A canvas frame and its width.',
)

export const frameSizesSchema = described(
  z.array(frameSizeSchema).min(1).max(MAX_FRAMES),
  'The canvas frames in the order they stand side by side; the first is the primary one. A frame keeps its page and its place while its frameId stays. A new one goes right of the frame before it, and the frames right of a change move along.',
)

const frameLayoutSchema = named(
  'FrameLayout',
  z.strictObject({
    frameId: idSchema,
    role: frameRoleSchema,
    viewport: described(
      presetIdSchema,
      "The widest of hello's presets that fits in the frame's width, else the narrowest.",
    ),
    rect: described(
      rectSchema,
      "At the frame's origin, which frames.move sets, and as large as the viewport its document renders in, the frame's border left out.",
    ),
    ready: described(
      z.boolean(),
      'Whether the document loaded in the frame and its layout settled; the frame is hidden until then.',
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
    'The canvas frames, whenever one moves, resizes or gets ready.',
    z.strictObject({
      frames: z.array(frameLayoutSchema),
      world: described(
        rectSchema,
        'The world the page scrolls, in world coordinates; a world point p sits at p - (world.x, world.y) in the document, in CSS pixels.',
      ),
    }),
  ),
})

const generationSchema = nonNegativeIntSchema.max(1_000_000)

const framesMoveSchema = z.strictObject({
  frameId: idSchema,
  origin: pointSchema,
  generation: described(
    generationSchema.optional(),
    "Lifts the frame for a native that drags it by its layer: the frame has a layer of its own with a marker first in it, which names this origin once the page's layers have the frame there. A move without one puts the frame down.",
  ),
})

const framesResizeSchema = z.strictObject({
  frameId: idSchema,
  width: frameWidthSchema,
  generation: described(
    generationSchema.optional(),
    'Lifts the frame as in frames.move, its marker naming the newest width its document is laid out in.',
  ),
})

export const canvasNativeMessages = defineMessages({
  'camera.show': event(
    'Shows the canvas with camera, for a native that announced camera: the page transforms the world to it and marks its layers with generation.',
    z.strictObject({
      camera: cameraSchema,
      generation: described(
        generationSchema,
        "Names this camera in the marker's layer once the page's layers show it. A CSS length carries it there, exact for whole numbers of this size, so native starts over before 1,000,000.",
      ),
      sharp: described(
        z.boolean(),
        "Draws the frames at the camera's scale, for a camera that rests. False keeps each frame in a layer of its own, drawn at 100%, which another camera moves without drawing the frame anew.",
      ),
      backdropFilters: described(
        z.boolean().optional(),
        'For a page that announced backdropFilters: false draws the frames without theirs, which the system blends anew for every picture of a canvas that moves. They are drawn by default.',
      ),
    }),
  ),
  'camera.fit': request(
    "The camera of the web editor's Reset View in a web view of view's size: the primary frame, or every frame without one, across the width inside the insets at up to 100%, its top 24 points below the top inset for the frame labels.",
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
    framesMoveSchema,
  ),
  'frames.resize': event(
    'Lays a frame out at another width while native drags its edge; the frames right of it keep their distance to it, and its viewport stays until Configure gives it the width. A cancelled drag ends with the old width, since an equal Configure changes nothing.',
    framesResizeSchema,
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
export type FramesMove = z.infer<typeof framesMoveSchema>
export type FramesResize = z.infer<typeof framesResizeSchema>
