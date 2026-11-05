import * as z from 'zod'

import { viewportPresetSchema } from './canvas.js'
import { defineMessages, request } from './catalog.js'
import {
  emptySchema,
  insetsSchema,
  languageTagSchema,
  timeZoneSchema,
} from './primitives.js'
import { described, named } from './registry.js'
import { capabilitiesSchema, protocolVersionSchema } from './version.js'

const peerShape = {
  protocol: protocolVersionSchema,
  capabilities: capabilitiesSchema,
}

const configureSchema = named(
  'Configure',
  z.strictObject({
    ...peerShape,
    input: described(
      z.enum(['pointer', 'touch']),
      'How the user points: with touch the page leaves selection to selection.at and edits a field in place after a long press instead of hinting at the one under the pointer.',
    ),
    insets: insetsSchema,
    readOnly: described(
      z.boolean(),
      'Turns editing off, e.g. after a major version mismatch.',
    ),
    locale: described(
      languageTagSchema,
      "The language the page renders in, one of hello's locales; it takes precedence over the account's language and is never saved.",
    ),
    timeZone: described(
      timeZoneSchema,
      "The time zone the page formats dates in; it takes precedence over the account's and is never saved.",
    ),
  }),
  'The configuration of the native app.',
)

export const handshakePageMessages = defineMessages({
  hello: request(
    'Opens the session once the page is ready; native answers with its configuration.',
    z.strictObject({
      ...peerShape,
      surface: z.enum(['canvas', 'richtext']),
      presets: z.array(viewportPresetSchema),
      locales: described(
        z.array(languageTagSchema).min(1),
        'The languages the page renders.',
      ),
    }),
    configureSchema,
  ),
})

export const handshakeNativeMessages = defineMessages({
  configure: request(
    'Replaces the configuration, e.g. when the insets change.',
    configureSchema,
    emptySchema,
  ),
})

export type Configure = z.infer<typeof configureSchema>
