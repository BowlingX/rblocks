import * as z from 'zod'

import { defineMessages, request } from './catalog.js'
import { documentKindSchema } from './document.js'
import { emptySchema, fieldRefSchema, idSchema } from './primitives.js'
import { described } from './registry.js'

const routeOpenSchema = z.strictObject({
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
    fieldRefSchema.nullable(),
    'The field the full screen richtext editor edits; null shows the canvas.',
  ),
})

export const navigationNativeMessages = defineMessages({
  'route.open': request(
    "Shows another route in place, as the native page's URL names one, keeping the session, its sign-in, the connection and the URL's other parameters such as group. The page answers once the previous route's document stopped reporting and the new one rendered, so every message after the reply is the new route's. A page keeps the surface it loaded with: a canvas page opens canvas routes and a richtext page richtext routes, and rejects the others. Only a page that announced navigation answers it.",
    routeOpenSchema,
    emptySchema,
  ),
})

export type RouteOpen = z.infer<typeof routeOpenSchema>
