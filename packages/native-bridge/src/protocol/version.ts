import * as z from 'zod'

import { nonNegativeIntSchema } from './primitives.js'
import { named } from './registry.js'

/** The protocol this build speaks. Minors only add; a different major turns the native app read-only. */
export const PROTOCOL_VERSION = { major: 1, minor: 0 } as const

export const protocolVersionSchema = named(
  'ProtocolVersion',
  z.strictObject({ major: nonNegativeIntSchema, minor: nonNegativeIntSchema }),
)

export type ProtocolVersion = z.infer<typeof protocolVersionSchema>

/** The features a peer can implement; peers ignore values they do not know. */
export const CAPABILITIES = [
  'canvas',
  'outline',
  'inspector',
  'richtext',
  'presence',
  'navigation',
  'scale',
] as const

export type Capability = (typeof CAPABILITIES)[number]

export const capabilitiesSchema = named(
  'Capabilities',
  z.array(z.string().min(1)),
  `The features a peer implements, out of ${CAPABILITIES.join(', ')}; values a peer does not know are ignored. The page streams what belongs to a feature only to a native that announced it. A page that announces navigation opens routes in place with route.open. A native that announces scale renders the canvas page at the viewport scale the page sets, which the page lowers as the camera zooms out so WebKit rasterizes the frames no finer than they show; geometry stays in web view coordinates.`,
)

/** The side that has to update before the two can edit together: none within one major, else the one on the older major. */
export function outdatedSide(
  page: ProtocolVersion,
  native: ProtocolVersion,
): 'page' | 'native' | null {
  if (page.major === native.major) return null
  return page.major < native.major ? 'page' : 'native'
}
