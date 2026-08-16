import { z } from 'zod'

import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { ToolServer } from './guard.js'

import { summarizeComponent } from '../registry/project-schema.js'
import {
  ReferenceFieldSchema,
  RichTextConstraintSchema,
} from './constraint-schemas.js'
import { errorResult, jsonResult } from './result.js'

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
})

const DescriptorSchema = z.object({
  type: z.string(),
  displayLabel: z.string().optional(),
  propsSchema: z.record(z.string(), z.unknown()),
  slots: z.array(SlotSchema),
  externalFields: z.array(z.string()),
  richText: z.array(RichTextConstraintSchema),
  references: z.array(ReferenceFieldSchema),
  defaultProps: z.record(z.string(), z.unknown()).optional(),
  defaultSlots: z.record(z.string(), z.array(z.string())).optional(),
})

const DescribeOutputSchema = z.object({
  components: z.array(DescriptorSchema),
})

const DescribeInputSchema = z.object({
  types: z
    .array(z.string())
    .min(1)
    .describe(
      'Component type names from list_components. Pass every type you intend to author in one call.',
    ),
})

export type DescribeComponentInput = z.infer<typeof DescribeInputSchema>

const LIST_DESCRIPTION = [
  'List the CMS component types this project defines, as a summary:',
  'the type name, its label, and the names of the slots it exposes.',
  'Call describe_component before authoring props — it takes a list of types,',
  'so describe every type the page needs in one call rather than one at a time.',
  'The full prop schemas are deliberately not returned here.',
].join(' ')

const DESCRIBE_DESCRIPTION = [
  'Describe one or more component types: their props as a JSON Schema, the',
  'slots each exposes and which child types those accept, the prop paths',
  'resolved from external data sources, the defaults applied on creation, and',
  'the authoring constraints on any richtext prop. Pass every type the page',
  'needs in one call; describing them one at a time only costs round trips.',
  'Read `defaultProps` and `defaultSlots` before creating one. A prop omitted',
  'entirely is filled from `defaultProps`, but that merge is one level deep:',
  'naming a key replaces its whole value, so a partial object loses the sibling',
  "defaults nested inside it — either falling back to that prop schema's own",
  'default or failing validation. To change one field of a nested object, send',
  'the whole object.',
  'Every slot named in `defaultSlots` is created already holding those child',
  'types as real nodes with real content — so appending to such a slot ADDS to',
  'that content rather than filling an empty slot, and the seeded copy is',
  "shared with every other document built from this component. edit_document's",
  'add_component takes `"seedDefaultSlots": false` to create those slots empty',
  'instead, or `["<slotName>", …]` to empty only the slots it names. Only the',
  'child types are reported here, not the copy they carry — read it back with',
  'get_document if you need to see what a seeded slot holds.',
  'Richtext constraints are not expressible in JSON Schema: each entry carries',
  'an `example` document to copy, the `headingLevels` it accepts where it can',
  'hold a heading, and `singleBlock` when it holds exactly one block. Node',
  'names do not follow the tag name — tag `inline` requires a node named',
  '`inlineSpan` — so copy the `example`. Where a field declares `assetKinds`',
  'the `example` also carries an `asset` block node, the shape an image takes',
  'inside richtext. Write `attrs.id`; `kind`, `width`, `height` and `thumbhash`',
  'are filled from the library row, exactly as a reference prop is. Beside the',
  'id the node also takes `alt` for this placement and, on an image, `priority`',
  '(above the fold) and `image` (the same crop, focal point and orientation',
  'keys `AssetImageOptions` lists). A richtext entry reporting',
  '`imageEdit: false` refuses `image` on its asset nodes.',
  'Where a field lists `linkKinds`, its text takes a `link` mark carrying',
  '`kind` plus, on any kind, `target` (`_self` or `_blank`), `query` and',
  '`anchor`. `external` takes `href` — http(s), mailto:, tel:, or a path',
  'starting with "/". `document` takes a page row id from find_documents,',
  '`asset` an asset id in `asset.id`; both are rebuilt from the row. A field',
  'without `linkKinds` rejects the mark.',
  "edit_document validates richtext against the field's own schema and rejects",
  'a batch that violates it, naming',
  'each problem; content reaching storage by other routes is not checked and is',
  'silently dropped when an editor next opens the document.',
  'A richtext field on an existing document is edited per block with',
  "edit_document's `edit_richtext` op; a `singleBlock` field is one block,",
  'edited with `replace` at index 0.',
  'Every path in `references` is written as an id: an asset id from',
  'find_assets, a page row id from find_documents, or null to clear it',
  '(`multiple` fields take an array of ids). edit_document builds the stored',
  'object from the row, so addressing one of its snapshot keys, as in',
  '`image.id`, is refused. An asset prop also takes the keys `propsSchema`',
  'lists under `AssetReference`, beside the id or at their own path. Those',
  'describe the placement and are stored as written.',
  'A `*` in a richtext or reference path stands for any index of the array at',
  'that position; write the concrete index when addressing it.',
].join(' ')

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
    () =>
      jsonResult({
        components: components.map((component) =>
          summarizeComponent(component),
        ),
      }),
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
    ({ types }) => {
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
      return jsonResult({ components: found })
    },
  )
}
