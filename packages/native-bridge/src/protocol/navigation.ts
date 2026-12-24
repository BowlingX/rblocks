import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import { documentKindSchema } from './document.js'
import { documentFieldSchema, emptySchema, idSchema } from './primitives.js'
import { described, named } from './registry.js'

const routeSchema = named(
  'RouteOpenPayload',
  z.strictObject({
    treeRowId: described(
      idSchema.nullable(),
      'The tree row to open; null opens none.',
    ),
    kind: described(documentKindSchema, 'The tree the row is in.'),
    variantId: described(
      idSchema.nullable(),
      "The variant to open; null, or one the row's document does not have, opens its default variant.",
    ),
    richtext: described(
      documentFieldSchema.nullable(),
      'The field the full screen richtext editor edits; null shows the canvas.',
    ),
  }),
)

export const navigationNativeMessages = defineMessages({
  'route.open': request(
    "Shows another route in place, as the native page's URL names one, keeping the session, its sign-in, the connection and the URL's other parameters such as group. The page posts route.opened once the previous route's document stopped reporting and answers once the new route rendered. A page keeps the surface it loaded with: a canvas page opens canvas routes and a richtext page richtext routes, and rejects the others. Only a page that announced navigation answers it.",
    routeSchema,
    emptySchema,
  ),
})

export const navigationPageMessages = defineMessages({
  'symbol.open': event(
    'Asks native to open the symbol a mouse double-clicked on the canvas.',
    z.strictObject({
      symbolId: described(idSchema, "The symbol's document."),
    }),
  ),
  'route.opened': event(
    'Starts a route that route.open opened: every message the page posted before it belongs to the previous route, every one after it to this one. Native drops what it kept of the previous route here rather than at the reply to route.open, which WebKit may deliver after later messages.',
    routeSchema,
  ),
})

export type RouteOpen = z.infer<typeof routeSchema>
