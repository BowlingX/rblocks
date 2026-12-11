import * as z from 'zod'

import { VIEWPORT_PRESET_IDS } from './canvas.js'
import { defineMessages, request } from './catalog.js'
import { emptySchema, sizeSchema } from './primitives.js'
import { described, named } from './registry.js'

const componentBatchSchema = named(
  'ComponentBatch',
  z.strictObject({
    types: z.array(z.string().min(1)).min(1),
    tile: described(sizeSchema, 'The box of each preview, in CSS pixels.'),
    columns: z.number().int().positive(),
    viewport: described(
      z.enum(VIEWPORT_PRESET_IDS),
      'The viewport each component is laid out in before it is scaled into its box.',
    ),
    colorScheme: z.enum(['light', 'dark']),
    limit: described(
      z.number().int().positive(),
      'How long the previews may take to show, in ms.',
    ),
  }),
  "Component previews on a grid from the page's origin: preview n stands in column n % columns, row by row.",
)

export const componentsNativeMessages = defineMessages({
  'components.render': request(
    'Draws one batch of component previews in place of the last one, for native to photograph. Answered once every preview shows with its fonts and images, 200 ms after only components that render without any height are left, or once the limit passed; the next batch answers this one with every type late.',
    componentBatchSchema,
    z.strictObject({
      late: described(
        z.array(z.string()),
        "The types that don't show: unknown, without defaults that render, or late.",
      ),
    }),
  ),
  'components.clear': request(
    'Drops the previews; a batch that still waits is answered with every type late.',
    emptySchema,
    emptySchema,
  ),
})

export type ComponentBatch = z.infer<typeof componentBatchSchema>
