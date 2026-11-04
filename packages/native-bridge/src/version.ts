import { SUPPORTED_LOCALES } from '@rblocks/core/internal/app/intl/locales/index.js'
import { VIEWPORT_PRESET_IDS, viewportFrame } from '@rblocks/core/viewport'

import type { Capability } from '#protocol'

import packageJson from '#package.json' with { type: 'json' }
import { PROTOCOL_VERSION } from '#protocol'

/** The version of `@rblocks/native-bridge` this build ships. */
export const NATIVE_BRIDGE_VERSION = packageJson.version

const PAGE_CAPABILITIES = [
  'canvas',
  'outline',
  'richtext',
  'inspector',
  'presence',
  'navigation',
] as const satisfies readonly Capability[]

/** What the native page speaks and implements; it announces it in `hello` and the site in its discovery document. */
export function pageDescriptor() {
  return {
    protocol: {
      min: { major: PROTOCOL_VERSION.major, minor: 0 },
      max: PROTOCOL_VERSION,
    },
    capabilities: [...PAGE_CAPABILITIES],
    presets: VIEWPORT_PRESET_IDS.map((id) => viewportFrame(id)),
    locales: [...SUPPORTED_LOCALES],
  }
}
