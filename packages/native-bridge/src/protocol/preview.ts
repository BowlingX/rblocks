import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import { emptySchema, idSchema } from './primitives.js'
import { described, named } from './registry.js'

const previewSelectionSchema = named(
  'PreviewSelection',
  z.discriminatedUnion('mode', [
    z.strictObject({ mode: z.literal('automatic') }),
    z.strictObject({
      mode: z.literal('date'),
      at: z.iso.datetime({ offset: true }),
    }),
    z.strictObject({ mode: z.literal('variant'), variant: idSchema }),
  ]),
)

export type PreviewSelection = z.infer<typeof previewSelectionSchema>

const previewDocumentSchema = named(
  'PreviewDocument',
  z.strictObject({
    documentId: idSchema,
    variantId: described(idSchema, 'The variant the page renders.'),
    variantName: z.string(),
    variants: z.array(z.strictObject({ id: idSchema, name: z.string() })),
  }),
)

const previewSettingsSchema = named(
  'PreviewSettings',
  z.strictObject({
    document: described(
      previewDocumentSchema.nullable(),
      'Null on a page that renders no document.',
    ),
    selection: described(
      previewSelectionSchema,
      'What the settings start with: the rendered variant while the session pins it, else the pinned date, else automatic.',
    ),
    otherPins: described(
      z.boolean(),
      'Whether the session also pins variants of other documents, which stay pinned after Apply.',
    ),
  }),
)

export const previewPageMessages = defineMessages({
  'preview.state': event(
    "The preview session of the page: its settings, or null while it renews, and whether preview ended because the editor's login refused it. Sent once native answered hello and whenever it changes, including after a client navigation.",
    z.strictObject({
      settings: previewSettingsSchema.nullable(),
      ended: z.boolean(),
    }),
  ),
})

export const previewNativeMessages = defineMessages({
  'preview.apply': request(
    "Applies the settings as the site's preview toolbar does, then reloads the page it shows; answers before the reload. A refusal ends preview and is rejected.",
    z.strictObject({ selection: previewSelectionSchema }),
    emptySchema,
  ),
  'preview.exit': request(
    'Ends draft preview, then reloads the page it shows as visitors see it; answers before the reload.',
    emptySchema,
    emptySchema,
  ),
})
