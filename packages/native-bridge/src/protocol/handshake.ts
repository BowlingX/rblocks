import * as z from 'zod'

import { frameSizesSchema, viewportPresetSchema } from './canvas.js'
import { defineMessages, request } from './catalog.js'
import {
  colorSchema,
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

const accentSchema = named(
  'AccentColor',
  z.strictObject({ light: colorSchema, dark: colorSchema }),
  'The color of what native has selected, in light and in dark appearance, for what the page draws around edited content.',
)

const configureSchema = named(
  'Configure',
  z.strictObject({
    ...peerShape,
    input: described(
      z.enum(['pointer', 'touch']),
      'Who selects: with touch the page leaves selection to selection.at; with pointer it selects on pointerdown. Hover and field hints follow any mouse or pen.',
    ),
    insets: insetsSchema,
    frames: frameSizesSchema,
    readOnly: described(
      z.boolean(),
      'Turns editing off, e.g. after a major version mismatch.',
    ),
    locale: described(
      languageTagSchema,
      "The language the page renders in, one of hello's locales; it takes precedence over the account's language and is never saved.",
    ),
    accent: accentSchema.optional(),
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
      surface: described(
        z.enum(['canvas', 'richtext', 'site', 'richtextValue', 'preview']),
        "The site surface is a page without a document that answers site, collections, csv, lookup, colors and assets messages. The richtextValue surface edits collection item values that richtext.load shows, without a document. The preview surface is a page of the site in draft preview, which hides the site's preview toolbar and answers preview messages.",
      ),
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
