import { envelopeSchema } from '../envelope.js'
import { nativeMessages, pageMessages } from '../messages.js'
import { named } from '../registry.js'

export const pageEnvelopeSchema = named(
  'PageEnvelope',
  envelopeSchema(pageMessages, nativeMessages),
  'Everything the page posts to native.',
)

export const nativeEnvelopeSchema = named(
  'NativeEnvelope',
  envelopeSchema(nativeMessages, pageMessages),
  'Everything native dispatches to the page.',
)
