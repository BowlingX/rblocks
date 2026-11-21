import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import {
  emptySchema,
  idSchema,
  jsonObjectSchema,
  jsonValueSchema,
  languageTagSchema,
  nodeRefSchema,
  nonNegativeIntSchema,
  pathSchema,
} from './primitives.js'
import { described, named } from './registry.js'

/** The most options a search lookup answers with. */
export const LOOKUP_LIMIT_MAX = 50

export const formIssueSchema = named(
  'FormIssue',
  z.strictObject({
    code: z.string().optional(),
    message: z.string(),
    path: pathSchema,
    branch: described(
      z
        .strictObject({
          unionPath: pathSchema,
          branchIndex: nonNegativeIntSchema,
          branchLabel: z.string().optional(),
        })
        .optional(),
      'The union option the issue belongs to, when the value failed every option.',
    ),
  }),
)

export const lookupOptionSchema = named(
  'LookupOption',
  z.strictObject({
    value: jsonValueSchema,
    label: z.string(),
    description: z.string().optional(),
    image: described(z.string().optional(), 'Thumbnail URL.'),
    parent: described(
      jsonValueSchema.optional(),
      "Tree lookups: the parent option's value; absent for roots.",
    ),
    selectable: described(
      z.boolean().optional(),
      'False for options that only group others.',
    ),
  }),
)

const richTextPlaceholderSchema = named(
  'RichTextPlaceholder',
  z.strictObject({
    type: z.literal('doc'),
    $rt: z.literal(true),
    text: described(
      z.string().optional(),
      "The start of the field's text: a line per block with text, cut with an ellipsis when longer. Empty for a field without text, absent from a page that sends no previews. The page ignores it when it comes back.",
    ),
  }),
  'Stands in a form value for a richtext field, which the inspector does not edit.',
)

const propsSchema = z.record(
  z.string(),
  z.union([richTextPlaceholderSchema, jsonValueSchema]),
)

const formSchema = named(
  'InspectorForm',
  z.strictObject({
    type: z.string().min(1),
    title: z.string(),
    jsonSchema: jsonObjectSchema,
    uiSchema: described(
      jsonObjectSchema,
      'The UI schema, with option labels rendered to text and SVG.',
    ),
    value: propsSchema,
  }),
)

const nodeValueSchema = named(
  'NodeValue',
  z.strictObject({
    nodeId: idSchema,
    value: described(
      propsSchema,
      'The props as JSON. The __id of list items and every RichTextPlaceholder, at any depth, must come back unchanged.',
    ),
  }),
)

const issuesSchema = z.array(formIssueSchema)

const updateSeqSchema = named(
  'UpdateSeq',
  nonNegativeIntSchema.clone(),
  'Orders inspector.update requests; the page reports the last one it took in inspector.value.',
)

const colorValuesSchema = z.array(z.string())

const colorsSchema = described(
  z.array(z.string().nullable()),
  "Each value's color as rgb() or rgba(), in order; null where it depends on the element it is used on (currentColor, inherit, an undefined variable) or is no color.",
)

const resolvedColorsSchema = named(
  'ResolvedColors',
  z.strictObject({ values: colorValuesSchema, colors: colorsSchema }),
)

const lookupOptionsSchema = named(
  'LookupOptions',
  z.strictObject({ options: z.array(lookupOptionSchema) }),
)

const externalFieldSchema = named(
  'ExternalField',
  z.strictObject({
    path: pathSchema,
    status: z.enum(['loading', 'resolved', 'error']),
    error: described(
      z.string().optional(),
      'Why the field failed to load; only with status error.',
    ),
  }),
)

const externalItemSchema = named(
  'ExternalItem',
  z.strictObject({
    path: described(pathSchema, "The list item's path, ending in its index."),
    id: described(idSchema, "The item's __id."),
  }),
)

const externalReportSchema = named(
  'InspectorExternal',
  z.strictObject({
    nodeId: idSchema,
    inScope: described(
      z.boolean(),
      'Some external field has an input under the union options the props chose, so refreshing the node loads something; the web form offers the node refresh then.',
    ),
    fields: described(
      z.array(externalFieldSchema),
      'The fields loaded or loading, by path.',
    ),
    stale: described(
      z.array(pathSchema),
      'The fields whose input changed since they loaded, or that never loaded.',
    ),
    items: described(
      z.array(externalItemSchema),
      'The list items the paths of fields and stale pass through, each with its __id. The paths name items by their index as the page read the props; native finds an item it moved since by its __id.',
    ),
  }),
)

const lookupNameSchema = described(
  z.string().min(1),
  'The name the lookup resolver is registered under.',
)

export const inspectorPageMessages = defineMessages({
  'inspector.value': event(
    'The props of the watched node whenever they change, after its describe reply; while an invalid edit is held back, the value as edited.',
    nodeValueSchema.extend({
      pending: described(
        z.boolean(),
        'An invalid edit is held back; the document keeps the props from before it.',
      ),
      updateSeq: described(
        updateSeqSchema.nullable(),
        'The seq of the last inspector.update the page took before it read this value, also one that failed once taken, though none refused as read_only or invalid_payload; null before the first. A value with an older seq than the update native sent last may predate that update.',
      ),
    }),
  ),
  'inspector.external': event(
    'The external fields of the watched node whenever they change, after inspector.watch; only for a node whose schema has external fields.',
    externalReportSchema,
  ),
  'inspector.invalidated': event(
    'Every form described so far is stale, e.g. after the locale changed; describe again what is shown.',
    emptySchema,
  ),
  'inspector.colorsChanged': event(
    'Colors inspector.resolveColors answered that draw differently now, e.g. after the color scheme or a stylesheet changed.',
    resolvedColorsSchema,
  ),
})

export const inspectorNativeMessages = defineMessages({
  'inspector.describe': request(
    'The form of a node: its JSON and UI schema and its props.',
    nodeRefSchema,
    z.strictObject({
      form: described(formSchema.nullable(), 'Null for a node without a form.'),
      locale: described(
        languageTagSchema,
        'The language the form is described in; a form that arrives after inspector.invalidated in another language than the page renders now is stale.',
      ),
      external: described(
        externalReportSchema.optional(),
        "The node's external fields as inspector.external reports them once it is watched, so a form shows them from its start; only for a node whose schema has external fields, on a page that loads them.",
      ),
    }),
  ),
  'inspector.watch': event(
    'Streams inspector.value for a node; null stops.',
    z.strictObject({ nodeId: idSchema.nullable() }),
  ),
  'inspector.validate': request(
    "Validates props against the node's schema, refinements included.",
    nodeValueSchema,
    z.strictObject({ issues: issuesSchema }),
  ),
  'inspector.update': request(
    'Writes props edited at path, or every changed top-level prop for a null path. An invalid value is held back until a valid one merges the form over edits made elsewhere.',
    nodeValueSchema.extend({
      path: pathSchema.nullable(),
      seq: updateSeqSchema,
    }),
    z.strictObject({
      issues: issuesSchema,
      pending: described(z.boolean(), 'The value is held back as invalid.'),
    }),
  ),
  'inspector.refreshExternal': request(
    'Loads external fields of the watched node again: the one at path, or every one in scope for a null path. Their progress arrives in inspector.external; a node that is gone is not_found.',
    z.strictObject({ nodeId: idSchema, path: pathSchema.nullable() }),
    emptySchema,
  ),
  'inspector.lookup': request(
    'Searches the options of a lookup.',
    z.strictObject({
      lookup: lookupNameSchema,
      query: z.string(),
      limit: described(
        z.number().int().positive().max(LOOKUP_LIMIT_MAX),
        'The most options native shows; list and tree lookups answer with all matches.',
      ),
    }),
    lookupOptionsSchema,
  ),
  'inspector.resolveLookup': request(
    'The options of stored lookup values, to label them.',
    z.strictObject({
      lookup: lookupNameSchema,
      values: z.array(jsonValueSchema),
    }),
    lookupOptionsSchema,
  ),
  'inspector.resolveColors': request(
    'The colors stored color values draw as on the page, such as var(--brand), for native to show them; the page reports later changes as inspector.colorsChanged.',
    z.strictObject({ values: colorValuesSchema }),
    z.strictObject({ colors: colorsSchema }),
  ),
})

export type FormIssue = z.infer<typeof formIssueSchema>
export type LookupOption = z.infer<typeof lookupOptionSchema>
export type InspectorForm = z.infer<typeof formSchema>
export type ExternalField = z.infer<typeof externalFieldSchema>
export type ExternalItem = z.infer<typeof externalItemSchema>
