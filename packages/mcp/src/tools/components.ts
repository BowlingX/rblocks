import { isEmptyObject } from 'es-toolkit'
import * as z from 'zod'

import type {
  ComponentDescriptor,
  SlotDescriptor,
} from '#registry/project-schema.js'

import { summarizeComponent } from '#registry/project-schema.js'

import type { ToolServer } from './guard.js'

import {
  LookupFieldSchema,
  ReferenceFieldSchema,
  RichTextConstraintSchema,
} from './constraint-schemas.js'
import { errorResult, jsonResult } from './result.js'
import { exampleSharer, hoistDefs } from './shared-parts.js'

const SummarySchema = z.object({
  type: z.string(),
  displayLabel: z.string().optional(),
  slots: z.array(z.string()),
})

const ListOutputSchema = z.object({ components: z.array(SummarySchema) })

const SlotSchema = z.object({
  name: z.string(),
  label: z.string().optional(),
  allowedTypes: z.array(z.string()),
}) satisfies z.ZodType<SlotDescriptor>

const DescriptorSchema = z.object({
  type: z.string(),
  displayLabel: z.string().optional(),
  propsSchema: z.record(z.string(), z.unknown()),
  slots: z.array(SlotSchema),
  externalFields: z.array(z.string()),
  richText: z.array(RichTextConstraintSchema),
  references: z.array(ReferenceFieldSchema),
  lookups: z.array(LookupFieldSchema).optional(),
  defaultProps: z.record(z.string(), z.unknown()).optional(),
  defaultSlots: z.record(z.string(), z.array(z.string())).optional(),
}) satisfies z.ZodType<ComponentDescriptor>

const DescribeOutputSchema = z.object({
  components: z.array(DescriptorSchema),
  $defs: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('The definitions the `$ref`s of every `propsSchema` name.'),
  examples: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('Rich-text examples several `richText` entries share.'),
})

export const DescribeInputSchema = z.strictObject({
  types: z
    .array(z.string())
    .min(1)
    .describe(
      'Component type names from list_components. Pass every type you intend to author in one call.',
    ),
})

export type DescribeComponentInput = z.infer<typeof DescribeInputSchema>

export const LIST_DESCRIPTION = [
  'List the component types this project defines: type name, label and slot',
  'names. Call describe_component for the schemas, every needed type at once.',
].join(' ')

export const DESCRIBE_DESCRIPTION = [
  'Describe component types: props as JSON Schema, slots and the child types',
  'they accept, the defaults applied on creation, and the constraints on',
  'richtext and reference props. Pass every type the page needs in one call.',
  '`defaultProps` fill omitted props one level deep; `defaultSlots` name the',
  'slots seeded with shared example children, listed by type only.',
  'Each `richText` entry carries an `example` to copy (node names differ from',
  'tag names; a shared one is a `$ref` into `examples`), `singleBlock` when it holds one block, `headingLevels`,',
  '`assetKinds` where `asset` block nodes are allowed, `tables` where `table`',
  'blocks are (`colors` are the `background`s its editor offers; `colwidth` on',
  "the first row's cells sets column widths in pixels) and `linkKinds` where",
  '`link` marks are; the example shows one run per kind with the attrs it',
  'takes: `href`, a page row id in `document`, an asset id in `asset`. Write',
  'asset ids only; `kind` comes from the library, while `alt`, `caption`, `priority` and `image` may be set per',
  'placement, and `metadata` where an entry lists `overridable` keys (its',
  '`schema` validates the object).',
  '`references` are asset or link props written as an id, `{ "id": … }` or',
  'null; the stored object is built from the row. `lookups` are props whose',
  'value must be an option `value` from search_lookup, written exactly as',
  'returned; `list` and `tree` lookups list every option without a query. A `*`',
  'in a path stands for any array index. An entry with `branches` applies only',
  'where, for every entry, the value at `path` + `key` is one of `values` (or',
  'holds a value, when `values` is absent). Two entries may share a path.',
].join(' ')

export function listComponents(components: ComponentDescriptor[]) {
  return jsonResult({
    components: components.map((component) => summarizeComponent(component)),
  })
}

export function describeComponents(
  components: ComponentDescriptor[],
  { types }: DescribeComponentInput,
) {
  const byType = new Map(
    components.map((component) => [component.type, component]),
  )
  const found: ComponentDescriptor[] = []
  const unknown: string[] = []
  for (const type of new Set(types)) {
    const descriptor = byType.get(type)
    if (descriptor) found.push(descriptor)
    else unknown.push(`"${type}"`)
  }
  if (unknown.length > 0) {
    const known = components.map((component) => component.type).join(', ')
    return errorResult(
      `Unknown component ${unknown.length > 1 ? 'types' : 'type'} ${unknown.join(', ')}. Known types: ${known}`,
    )
  }
  const { schemas, $defs } = hoistDefs(
    found.map((component) => component.propsSchema),
  )
  const examples = exampleSharer(
    found.flatMap((component) => component.richText),
  )
  const shared = (component: ComponentDescriptor, index: number) => ({
    ...component,
    propsSchema: schemas[index]!,
    richText: component.richText.map((entry) => examples.share(entry)),
  })
  return jsonResult({
    components: found.map((component, index) => shared(component, index)),
    ...(isEmptyObject($defs) ? {} : { $defs }),
    ...(isEmptyObject(examples.examples)
      ? {}
      : { examples: examples.examples }),
  })
}

export function registerComponentTools(
  server: ToolServer,
  components: ComponentDescriptor[],
) {
  server.registerTool(
    'list_components',
    {
      title: 'List components',
      description: LIST_DESCRIPTION,
      outputSchema: ListOutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => listComponents(components),
  )

  server.registerTool(
    'describe_component',
    {
      title: 'Describe components',
      description: DESCRIBE_DESCRIPTION,
      inputSchema: DescribeInputSchema,
      outputSchema: DescribeOutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (input) => describeComponents(components, input),
  )
}
