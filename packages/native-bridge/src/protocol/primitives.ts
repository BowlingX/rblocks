import * as z from 'zod'

import { described, named } from './registry.js'

/** A non-empty identifier, such as a node, frame or request id. */
export const idSchema = z.string().min(1)

/** A count, index or sequence number. */
export const nonNegativeIntSchema = z.number().int().nonnegative()

const coordinate = z.number()
const extent = z.number().nonnegative()

export const pointSchema = named(
  'Point',
  z.strictObject({ x: coordinate, y: coordinate }),
)

export const rectSchema = named(
  'Rect',
  z.strictObject({
    x: coordinate,
    y: coordinate,
    width: extent,
    height: extent,
  }),
)

export const insetsSchema = named(
  'Insets',
  z.strictObject({ top: extent, right: extent, bottom: extent, left: extent }),
  'Edges of the web view that native chrome covers, in web view coordinates.',
)

export const sizeSchema = named(
  'Size',
  z.strictObject({ width: extent, height: extent }),
)

export const cameraSchema = named(
  'Camera',
  pointSchema.extend({ scale: z.number().positive() }),
  'The canvas camera: the world point at the top left of the web view and the zoom factor.',
)

export const colorSchema = named(
  'Color',
  z.string().regex(/^#[0-9a-f]{6}$/iu),
  'A six digit hex color such as #1e88e5.',
)

export const jsonValueSchema = named('JsonValue', z.json())

export const jsonObjectSchema = named(
  'JsonObject',
  z.record(z.string(), jsonValueSchema),
)

export const schemaFormSchema = named(
  'SchemaForm',
  z.strictObject({
    jsonSchema: jsonObjectSchema,
    uiSchema: described(
      jsonObjectSchema,
      'The UI schema, with option labels rendered to text and SVG.',
    ),
  }),
  "A form that is no node's, such as the site's asset metadata or a collection item.",
)

export const pathSchema = named(
  'Path',
  z.array(z.union([z.string(), nonNegativeIntSchema])),
  'Object keys and array indexes from the root of a value.',
)

export const graphicSchema = named(
  'Graphic',
  z.strictObject({ svg: z.string().min(1) }),
  'An icon as standalone SVG markup.',
)

export const relativePositionSchema = named(
  'RelativePosition',
  z.enum(['before', 'after', 'inside']),
)

export const frameRectSchema = named(
  'FrameRect',
  z.strictObject({ frameId: idSchema, rect: rectSchema }),
  'A rect in one canvas frame, in world coordinates.',
)

export const nodeRefSchema = named(
  'NodeRef',
  z.strictObject({ nodeId: idSchema }),
)

export const fieldRefSchema = named(
  'FieldRef',
  nodeRefSchema.extend({
    fieldPath: described(
      z.string().min(1),
      'The richtext prop of the node, as a dotted path that names list items by index (items.0.body), like inspector paths and presence.',
    ),
  }),
)

/** A richtext field of the open document: a node's prop, or one of the document's properties. */
export const documentFieldSchema = named(
  'DocumentField',
  z.discriminatedUnion('kind', [
    fieldRefSchema.extend({ kind: z.literal('node') }),
    z.strictObject({
      kind: z.literal('document'),
      fieldPath: described(
        z.string().min(1),
        "A richtext field of the document's properties, as a dotted path like that of a node's.",
      ),
    }),
  ]),
  "A richtext field of the open document: a node's, or one of the document's properties.",
)

export const formTargetSchema = named(
  'FormTarget',
  z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('node'), nodeId: idSchema }),
    z.strictObject({ kind: z.literal('document') }),
  ]),
  "What a form edits: a node's props, or the properties of the open document.",
)

export const languageTagSchema = named(
  'LanguageTag',
  z.string().min(1),
  'A BCP 47 language tag such as de or en-GB.',
)

function isTimeZone(value: string) {
  try {
    return Boolean(
      new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions()
        .timeZone,
    )
  } catch {
    return false
  }
}

export const timeZoneSchema = named(
  'TimeZone',
  z.string().min(1).refine(isTimeZone, 'Unknown time zone'),
  'An IANA time zone such as Europe/Berlin.',
)

export const emptySchema = named('Empty', z.strictObject({}))

export const ranSchema = named(
  'Ran',
  z.strictObject({
    ran: described(
      z.boolean(),
      'False when nothing ran, e.g. for a feature that is off.',
    ),
  }),
)

export type DocumentField = z.infer<typeof documentFieldSchema>
export type FormTarget = z.infer<typeof formTargetSchema>
export type Point = z.infer<typeof pointSchema>
export type Rect = z.infer<typeof rectSchema>
export type Insets = z.infer<typeof insetsSchema>
export type Camera = z.infer<typeof cameraSchema>
export type Size = z.infer<typeof sizeSchema>
export type Graphic = z.infer<typeof graphicSchema>
export type JsonValue = z.infer<typeof jsonValueSchema>
export type JsonObject = z.infer<typeof jsonObjectSchema>
export type RelativePosition = z.infer<typeof relativePositionSchema>
