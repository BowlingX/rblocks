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
  'pointers',
  'camera',
] as const satisfies readonly Capability[]

/** What a native page implements beyond the surfaces. */
export interface PageOptions {
  /** Opens native's `route.open` in place, announced as `navigation`. */
  navigable: boolean
}

/** The options of `NativeBridge`, the native page `@rblocks/next` mounts. */
export const NATIVE_PAGE: PageOptions = { navigable: true }

function capabilitiesOf({ navigable }: PageOptions): Capability[] {
  return navigable
    ? [...PAGE_CAPABILITIES, 'navigation']
    : [...PAGE_CAPABILITIES]
}

/** What a native page with `options` speaks and implements; it announces it in `hello`, and the site that of `NATIVE_PAGE` in its discovery document. */
export function pageDescriptor(options: PageOptions) {
  return {
    protocol: {
      min: { major: PROTOCOL_VERSION.major, minor: 0 },
      max: PROTOCOL_VERSION,
    },
    capabilities: capabilitiesOf(options),
    presets: VIEWPORT_PRESET_IDS.map((id) => viewportFrame(id)),
    locales: [...SUPPORTED_LOCALES],
  }
}
