import type { McpServer } from '@modelcontextprotocol/server'

import { z } from 'zod'

import type { ComponentDescriptor } from '../registry/project-schema.js'

import { summarizeComponent } from '../registry/project-schema.js'
import { errorResult, jsonResult } from './result.js'

const SummarySchema = z.object({
  type: z.string(),
  displayLabel: z.string().optional(),
  slots: z.array(z.string()),
})

const ListOutputSchema = z.object({ components: z.array(SummarySchema) })

const LIST_DESCRIPTION = [
  'List the CMS component types this project defines, as a summary:',
  'the type name, its label, and the names of the slots it exposes.',
  'Call describe_component for a type before authoring its props —',
  'the full prop schemas are deliberately not returned here.',
].join(' ')

const DESCRIBE_DESCRIPTION = [
  'Describe one component type: its props as a JSON Schema, the slots it',
  'exposes and which child types each accepts, the prop paths resolved from',
  'external data sources, the defaults applied on creation, and the authoring',
  'constraints on any richtext prop.',
  'Read `defaultProps` and `defaultSlots` before creating one. A prop omitted',
  'entirely is filled from `defaultProps`, but that merge is one level deep:',
  'naming a key replaces its whole value, so a partial object loses the sibling',
  "defaults nested inside it — either falling back to that prop schema's own",
  'default or failing validation. To change one field of a nested object, send',
  'the whole object.',
  'Every slot named in `defaultSlots` is',
  'created already holding those child types as real nodes with real content —',
  'so appending to such a slot ADDS to that content rather than filling an',
  'empty slot, and the seeded copy is shared with every other document built',
  'from this component.',
  'Richtext constraints are not expressible in JSON Schema: each entry carries',
  'an `example` document to copy, the `headingLevels` it accepts where it can',
  'hold a heading, and `singleBlock` when it holds exactly one block. Node',
  'names do not follow the tag name — tag `inline` requires a node named',
  '`inlineSpan` — so copy the `example`. edit_document validates richtext',
  "against the field's own schema and rejects a batch that violates it, naming",
  'each problem; content reaching storage by other routes is not checked and is',
  'silently dropped when an editor next opens the document.',
  'A multi-block richtext field on an existing document is edited per block',
  "with edit_document's `edit_richtext` op; a `singleBlock` field is written",
  'whole with set_props.',
  'Every path in `references` is written as an id and nothing else: an asset',
  'id from find_assets, a page row id from find_documents, or null to clear it',
  '(`multiple` fields take an array of ids). The object `propsSchema` shows',
  'there is what gets STORED — edit_document builds it from the row, because',
  'the snapshot it carries is what renders and nothing re-reads the row later.',
  'Addressing a field inside one, as in `image.id`, is refused.',
  'A `*` in a richtext or reference path stands for any index of the array at',
  'that position; write the concrete index when addressing it.',
].join(' ')

export function registerComponentTools(
  server: McpServer,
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
      title: 'Describe component',
      description: DESCRIBE_DESCRIPTION,
      inputSchema: z.object({
        type: z.string().describe('Component type name from list_components.'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ type }) => {
      const descriptor = components.find((component) => component.type === type)
      if (!descriptor) {
        const known = components.map((component) => component.type).join(', ')
        return errorResult(
          `Unknown component type "${type}". Known types: ${known}`,
        )
      }
      return jsonResult(descriptor)
    },
  )
}
