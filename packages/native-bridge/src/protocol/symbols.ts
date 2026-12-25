import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import { nodeIdsSchema } from './nodes.js'
import { idSchema, nodeRefSchema } from './primitives.js'
import { described, named } from './registry.js'

const symbolContentSchema = named(
  'SymbolContent',
  z.strictObject({
    symbolId: described(idSchema, "The new symbol's document."),
    content: described(
      z.string().min(1),
      'What the document starts with, base64 encoded.',
    ),
  }),
)

export const symbolsNativeMessages = defineMessages({
  'symbols.live': event(
    'The symbols of the site outside the trash, once native knows them all, whenever they change and after each hello. The canvas shows a placeholder for any other; until the first list, every symbol shows its content.',
    z.strictObject({
      symbolIds: described(z.array(idSchema), 'The documents of the symbols.'),
    }),
  ),
  'symbol.extract': request(
    'Answers with the component and its descendants as the content of a new symbol, which native creates before symbol.place; the document keeps the component.',
    nodeRefSchema,
    symbolContentSchema,
  ),
  'symbol.place': request(
    'Puts a node that shows the symbol native created in the place of the component it came from, as one undo step, and selects it.',
    named(
      'SymbolPlace',
      z.strictObject({
        ...symbolContentSchema.shape,
        nodeId: described(idSchema, 'The component symbol.extract took.'),
        name: described(z.string(), "The new node's name."),
      }),
    ),
    z.strictObject({
      nodeId: described(
        idSchema.nullable(),
        'The new node; null when the component is gone.',
      ),
    }),
  ),
  'symbol.unlink': request(
    'Puts a copy of what the symbol holds in the place of the node that shows it, as one undo step, and selects and answers the new nodes. The symbol stays.',
    nodeRefSchema,
    nodeIdsSchema,
  ),
})

export type SymbolContent = z.infer<typeof symbolContentSchema>
