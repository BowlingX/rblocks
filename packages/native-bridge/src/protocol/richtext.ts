import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import { historySchema } from './document.js'
import {
  emptySchema,
  fieldRefSchema,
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
      asset: z.strictObject({
        $asset: z.literal(true),
        id: z.uuid(),
        kind: z.enum(['image', 'video', 'other']),
      }),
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

/** The minor that added `empty` and `focused` to the tool state and the edited field. */
export const CARET_STATE_MINOR = 1

/** Whether the selection of a field is a caret and whether the field has the focus; since 1.1, sent only to a peer on 1.1 or later. */
export const caretStateShape = {
  empty: described(
    z.boolean().optional(),
    'True while the selection is a caret, false while it covers content. Since 1.1.',
  ),
  focused: described(
    z.boolean().optional(),
    'True while the field has the focus. Since 1.1.',
  ),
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
  }),
  'The state of every tool in the layout, read from one snapshot of the editor.',
)

const initialSelectionSchema = described(
  z.union([z.literal('end'), nonNegativeIntSchema, pointSchema]),
  'Where the caret goes: the end of the field, a document position, or the position nearest a point in web view coordinates.',
)

export const richtextPageMessages = defineMessages({
  'richtext.activated': event(
    'A field started inline editing, by a double tap or richtext.activate.',
    fieldRefSchema.extend({
      layout: z.array(toolbarLayoutEntrySchema),
      state: toolbarStateSchema,
    }),
  ),
  'richtext.state': event(
    'The tool state of the active field, whenever it changes.',
    z.strictObject({ state: toolbarStateSchema }),
  ),
  'richtext.deactivated': event(
    'The active field stopped editing.',
    fieldRefSchema,
  ),
})

export const richtextNativeMessages = defineMessages({
  'richtext.activate': request(
    'Starts inline editing of a field; ran is false when the field cannot be edited in place.',
    fieldRefSchema.extend({ initialSelection: initialSelectionSchema }),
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
        'The selection in web view coordinates; null without an active field.',
      ),
    }),
  ),
  'richtext.deactivate': event('Ends inline editing.', emptySchema),
})

export type ToolbarCommand = z.infer<typeof toolbarCommandSchema>
export type ToolbarLayoutEntry = z.infer<typeof toolbarLayoutEntrySchema>
export type ToolbarState = z.infer<typeof toolbarStateSchema>
export type LinkValue = z.infer<typeof linkValueSchema>
