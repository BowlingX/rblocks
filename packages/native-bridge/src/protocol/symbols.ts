import * as z from 'zod'

import { defineMessages, event } from './catalog.js'
import { idSchema } from './primitives.js'
import { described } from './registry.js'

export const symbolsNativeMessages = defineMessages({
  'symbols.live': event(
    'The symbols of the site outside the trash, once native knows them all, whenever they change and after each hello. The canvas shows a placeholder for any other; until the first list, every symbol shows its content.',
    z.strictObject({
      symbolIds: described(z.array(idSchema), 'The documents of the symbols.'),
    }),
  ),
})
