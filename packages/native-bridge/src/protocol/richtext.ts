import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import { historySchema } from './document.js'
import { schemaRefSchema } from './forms.js'
import {
  documentFieldSchema,
  emptySchema,
  idSchema,
  jsonObjectSchema,
  nonNegativeIntSchema,
  pointSchema,
  ranSchema,
  rectSchema,
} from './primitives.js'
import { described, named } from './registry.js'

const MARKS = ['bold', 'italic', 'strike', 'code', 'highlight'] as const
const NODE_TOGGLES = ['blockquote', 'codeBlock'] as const
const ALIGNMENTS = [
  'alignLeft',
  'alignCenter',
  'alignRight',
  'alignJustify',
] as const
const LISTS = ['bulletList', 'orderedList'] as const
const TAGS = ['paragraph', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const

const markSchema = z.enum(MARKS)
const nodeToggleSchema = z.enum(NODE_TOGGLES)
const alignmentSchema = z.enum(ALIGNMENTS)
const listSchema = z.enum(LISTS)
const tagSchema = z.enum(TAGS)

const SLUG = '[a-z0-9](?:[a-z0-9._~-]*[a-z0-9])?'

const ASSET_KINDS = ['image', 'video', 'other'] as const
const ANCHORS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

const assetRefShape = {
  $asset: z.literal(true),
  id: z.uuid(),
  kind: z.enum(ASSET_KINDS),
}

const assetRefSchema = z.strictObject(assetRefShape)

const fractionSchema = z.number().min(0).max(1)

const imageOptionsSchema = named(
  'AssetImageOptions',
  z.strictObject({
    crop: described(
      z.strictObject({
        x: fractionSchema,
        y: fractionSchema,
        width: fractionSchema,
        height: fractionSchema,
      }),
      'The region to keep, as 0..1 fractions of the source; absent keeps the full frame.',
    ).optional(),
    focus: described(
      z.strictObject({ x: fractionSchema, y: fractionSchema }),
      'The point to keep in view, as 0..1 fractions of the source; absent centres it.',
    ).optional(),
    smartFocus: z.boolean().optional(),
    rotate: described(
      z.literal([90, 180, 270]),
      'Clockwise rotation in degrees.',
    ).optional(),
    flipH: z.boolean().optional(),
    flipV: z.boolean().optional(),
  }),
  "One placement's crop, focal point and orientation.",
)

const placementKeys = {
  alt: z.string().nullish(),
  caption: described(
    z.union([z.string(), z.literal(false)]),
    'Text replaces the inherited caption, false shows none.',
  ).nullish(),
  image: imageOptionsSchema.nullish(),
  watermark: z.boolean().nullish(),
  watermarkPosition: z.enum(ANCHORS).nullish(),
}

const metadataOverrideSchema = z.record(
  z.string(),
  z.union([z.string(), z.number()]),
)

const assetPlacementSchema = named(
  'AssetPlacement',
  z.strictObject({
    ...assetRefShape,
    ...placementKeys,
    priority: z.boolean().optional(),
    metadata: metadataOverrideSchema.nullish(),
  }),
  'An asset as fields and richtext store it: the asset and the keys an author set on this one placement. Priority, image, watermark and metadata apply to images only.',
)

const richtextAssetsSchema = named(
  'RichtextAssets',
  z.strictObject({
    blocks: described(
      z.array(z.enum(['image', 'video'])),
      'The kinds the field places as asset blocks, in the order to offer them; empty for a single block field.',
    ),
    accept: described(
      z.array(z.enum(ASSET_KINDS)),
      "The kinds the field's asset links point at.",
    ),
    imageEdit: described(
      z.boolean(),
      'Whether the image edit dialog offers crop, focal point and orientation.',
    ),
    caption: described(
      z.boolean(),
      'Whether a placement may set its own caption.',
    ),
    overrideKeys: described(
      z.array(z.string().min(1)),
      'The asset metadata keys a placement may override, as dot paths.',
    ),
  }),
  'What a richtext field does with assets: the blocks it places, what its links point at and what the image edit dialog offers for its images.',
)

const linkOptions = {
  target: z.enum(['_self', '_blank']).default('_self'),
  query: z.string().nullish(),
  anchor: z.string().nullish(),
}

export const linkValueSchema = named(
  'LinkValue',
  z.discriminatedUnion('kind', [
    z.strictObject({
      ...linkOptions,
      kind: z.literal('document'),
      document: z.strictObject({
        $link: z.literal(true),
        id: z.uuid(),
        slugPath: z
          .string()
          .regex(new RegExp(`^(?:${SLUG}(?:/${SLUG})*)?$`, 'u')),
      }),
    }),
    z.strictObject({
      ...linkOptions,
      kind: z.literal('external'),
      href: z.string().trim().min(1),
    }),
    z.strictObject({
      ...linkOptions,
      kind: z.literal('asset'),
      asset: assetRefSchema,
      download: z.boolean().nullish(),
    }),
  ]),
  'A link mark: to a document, an external URL or an asset.',
)

export const toolbarCommandSchema = named(
  'ToolbarCommand',
  z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('mark'), mark: markSchema }),
    z.strictObject({ type: z.literal('node'), node: nodeToggleSchema }),
    z.strictObject({
      type: z.literal('list'),
      list: described(
        listSchema.nullable(),
        'Null lifts the selection out of the active list.',
      ),
    }),
    z.strictObject({ type: z.literal('align'), align: alignmentSchema }),
    z.strictObject({ type: z.literal('tag'), tag: tagSchema }),
    z.strictObject({ type: z.literal('link'), value: linkValueSchema }),
    z.strictObject({ type: z.literal('unlink') }),
    z.strictObject({ type: z.literal('undo') }),
    z.strictObject({ type: z.literal('redo') }),
  ]),
)

export const toolbarLayoutEntrySchema = named(
  'ToolbarLayoutEntry',
  z.discriminatedUnion('kind', [
    z.strictObject({
      kind: z.literal('tool'),
      tool: z.enum([
        ...MARKS,
        'link',
        ...NODE_TOGGLES,
        'editImage',
        'assetCaption',
      ]),
    }),
    z.strictObject({
      kind: z.literal('align'),
      items: z.array(alignmentSchema),
    }),
    z.strictObject({ kind: z.literal('list'), items: z.array(listSchema) }),
    z.strictObject({ kind: z.literal('tags'), values: z.array(tagSchema) }),
    z.strictObject({ kind: z.literal('separator') }),
  ]),
  'One toolbar control in render order; separators between groups are entries of their own.',
)

const toolStateSchema = named(
  'ToolState',
  z.strictObject({ active: z.boolean(), enabled: z.boolean() }),
)

const linkStateSchema = named(
  'LinkState',
  toolStateSchema.extend({
    value: described(
      linkValueSchema.nullable(),
      'The link the selection touches, which the link editor opens with.',
    ),
  }),
)

type OptionalStates<K extends string> = {
  [Key in K]: z.ZodOptional<typeof toolStateSchema>
}

function optionalStates<const K extends string>(keys: readonly K[]) {
  return Object.fromEntries(
    keys.map((key) => [key, toolStateSchema.optional()]),
  ) as OptionalStates<K>
}

/** Whether the selection of a field is a caret and whether the field has the focus. */
export const caretStateShape = {
  empty: described(
    z.boolean(),
    'True while the selection is a caret, false while it covers content.',
  ),
  focused: described(z.boolean(), 'True while the field has the focus.'),
}

export const toolbarStateSchema = named(
  'ToolbarState',
  z.strictObject({
    tools: z.strictObject({
      ...optionalStates([...MARKS, ...NODE_TOGGLES, ...ALIGNMENTS, ...LISTS]),
      link: linkStateSchema.optional(),
    }),
    tag: described(
      tagSchema.nullable(),
      'The block type at the selection; null when the toolbar has no tag control.',
    ),
    history: historySchema,
    ...caretStateShape,
    asset: described(
      assetPlacementSchema.optional(),
      'The asset block the selection is on, as its placement; absent while the selection is on none.',
    ),
  }),
  'The state of every tool in the layout, read from one snapshot of the editor.',
)

const initialSelectionSchema = described(
  z.union([z.literal('end'), nonNegativeIntSchema, pointSchema]),
  'Where the caret goes: the end of the field, a document position, or the position nearest a point: in world coordinates on the canvas, in web view coordinates on the full-screen editor.',
)

const valueFieldRefSchema = named(
  'ValueFieldRef',
  z.strictObject({
    schema: schemaRefSchema,
    itemId: described(
      idSchema.nullable(),
      "The collection item; null for one not created yet, and for a new document's properties.",
    ),
    fieldPath: described(
      z.string().min(1),
      'The richtext field of the value, as a dotted path that names list items by index (sections.0.body), like form paths.',
    ),
  }),
  "A richtext field of a collection item or of a new document's properties.",
)

const richtextFieldSchema = named(
  'RichtextField',
  z.discriminatedUnion('kind', [
    ...documentFieldSchema.options,
    valueFieldRefSchema.extend({ kind: z.literal('value') }),
  ]),
  "The field an editor edits: a node's on canvas and full screen pages, a document property on full screen pages, a value's on the value page.",
)

const seqSchema = described(
  nonNegativeIntSchema,
  'Names one richtext.load; every load takes a higher one.',
)

const docSchema = described(
  jsonObjectSchema,
  'A ProseMirror document as items store it: {type: "doc", content}.',
)

export const richtextPageMessages = defineMessages({
  'richtext.activated': event(
    'A field started inline editing, by a double click, a long press or richtext.activate, or as the value page loaded an editable value.',
    z.strictObject({
      field: richtextFieldSchema,
      layout: z.array(toolbarLayoutEntrySchema),
      state: toolbarStateSchema,
      assets: described(
        richtextAssetsSchema.optional(),
        'Absent when the field neither places nor links assets.',
      ),
    }),
  ),
  'richtext.state': event(
    'The tool state of the active field, whenever it changes.',
    z.strictObject({ state: toolbarStateSchema }),
  ),
  'richtext.deactivated': event(
    'The active field stopped editing.',
    z.strictObject({ field: richtextFieldSchema }),
  ),
  'richtext.valueChanged': event(
    "The value page's value after an edit: the first edit at once, later ones at most every 250 ms. A pending edit goes before the reply to richtext.flush or richtext.unload and before a later load replaces its value.",
    z.strictObject({ seq: seqSchema, value: docSchema }),
  ),
})

export const richtextNativeMessages = defineMessages({
  'richtext.activate': request(
    'Starts inline editing of a field; ran is false when the field cannot be edited in place, as a document property never can on the canvas. The value page edits what richtext.load shows.',
    z.strictObject({
      field: documentFieldSchema,
      initialSelection: initialSelectionSchema,
    }),
    ranSchema,
  ),
  'richtext.command': request(
    'Runs a toolbar command on the active field.',
    z.strictObject({ command: toolbarCommandSchema }),
    ranSchema,
  ),
  'richtext.selectLink': request(
    'Grows a caret to the link around it, for the link editor.',
    emptySchema,
    z.strictObject({
      rect: described(
        rectSchema.nullable(),
        'The selection, in world coordinates on the canvas and web view coordinates on the full-screen editor; null without an active field.',
      ),
    }),
  ),
  'richtext.insertAsset': request(
    'Places an asset as a block after the selection of the active field, as the slash menu does; ran is false when the field places no blocks of its kind.',
    z.strictObject({ asset: assetRefSchema }),
    ranSchema,
  ),
  'richtext.editAsset': request(
    'Writes an image edit onto an asset block of the active field as the web image edit dialog does, only the keys the edit changed, so a concurrent edit of another key survives; ran is false when no block shows the asset, true also for an edit that changes nothing. Fails with rejected for what the field does not offer, such as an image while imageEdit is false, a caption while caption is false or a metadata key outside overrideKeys, for a metadata value the field schema refuses and for a crop outside the image.',
    z.strictObject({
      id: described(
        z.uuid(),
        'The asset of the block: the selected block when it shows this asset, else the only block of the field that does.',
      ),
      changes: described(
        z.strictObject({ ...placementKeys, priority: z.boolean().nullish() }),
        'The placement keys the edit changed, with null for a cleared one; trimmed alt text and captions, blank ones cleared. Keys that apply to images only are left alone on other kinds.',
      ),
      metadata: described(
        z
          .record(z.string(), z.union([z.string(), z.number(), z.null()]))
          .optional(),
        "The metadata override keys the edit set, or reset as null or blank text, which merge onto the block's override as it is then; absent when the edit left them alone.",
      ),
    }),
    ranSchema,
  ),
  'richtext.assetCaption': request(
    'Shows or hides the caption of the selected asset block: shown inherits the caption again, hidden stores false; ran is false while no asset block is selected.',
    z.strictObject({ shown: z.boolean() }),
    ranSchema,
  ),
  'richtext.deactivate': event('Ends inline editing.', emptySchema),
  'richtext.load': request(
    'Shows a value on the value page in place of the one shown so far, editable with the caret at its end unless readOnly, and answers once it shows. Fails with not_found for a collection or document type the site does not have or a path that names no richtext field of it.',
    z.strictObject({
      seq: seqSchema,
      field: valueFieldRefSchema,
      value: described(docSchema.nullable(), 'Null for an empty field.'),
      readOnly: z.boolean(),
    }),
    emptySchema,
  ),
  'richtext.flush': request(
    "Sends the shown value's pending edit as richtext.valueChanged before it answers, e.g. before a save.",
    emptySchema,
    emptySchema,
  ),
  'richtext.unload': request(
    'Stops showing the value seq names, after sending its pending edit; does nothing once a later load replaced it.',
    z.strictObject({ seq: seqSchema }),
    emptySchema,
  ),
})

export type ToolbarCommand = z.infer<typeof toolbarCommandSchema>
export type ToolbarLayoutEntry = z.infer<typeof toolbarLayoutEntrySchema>
export type ToolbarState = z.infer<typeof toolbarStateSchema>
export type LinkValue = z.infer<typeof linkValueSchema>
export type AssetPlacement = z.infer<typeof assetPlacementSchema>
export type RichtextAssets = z.infer<typeof richtextAssetsSchema>
export type RichtextField = z.infer<typeof richtextFieldSchema>
export type ValueFieldRef = z.infer<typeof valueFieldRefSchema>
