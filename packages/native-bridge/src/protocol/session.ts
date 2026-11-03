import * as z from 'zod'

import { defineMessages, request } from './catalog.js'
import { described } from './registry.js'

export const sessionPageMessages = defineMessages({
  'session.renew': request(
    'The server refused the web session; native renews it in the web view, e.g. with a new handoff, and the page retries what failed once.',
    z.strictObject({
      reason: described(
        z.enum(['graphql', 'collaboration']),
        'What the server refused: graphql for the API, collaboration for a document room.',
      ),
    }),
    z.strictObject({
      renewed: described(
        z.boolean(),
        'False when native could not renew it; the page then fails what it tried and native decides the rest, e.g. with a read-only configure.',
      ),
    }),
  ),
})
