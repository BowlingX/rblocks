import * as z from 'zod'

import { discoveryDocumentSchema } from '../discovery.js'
import { protocolRegistry } from '../registry.js'
import { PROTOCOL_VERSION } from '../version.js'
import { nativeEnvelopeSchema, pageEnvelopeSchema } from './envelope-schemas.js'

const documents = z.union([
  pageEnvelopeSchema,
  nativeEnvelopeSchema,
  discoveryDocumentSchema,
])

function sorted(definitions: Record<string, unknown> = {}) {
  return Object.fromEntries(
    Object.entries(definitions).toSorted(([a], [b]) => a.localeCompare(b)),
  )
}

/** The JSON Schema of every protocol document: page and native envelopes and the discovery document. */
export function protocolJsonSchema() {
  const { $defs, ...root } = z.toJSONSchema(documents, {
    target: 'draft-2020-12',
    io: 'input',
    metadata: protocolRegistry,
  })
  return {
    ...root,
    title: 'rblocks native bridge protocol',
    'x-rblocks-protocol': PROTOCOL_VERSION,
    $defs: sorted($defs),
  }
}
