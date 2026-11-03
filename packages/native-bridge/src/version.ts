import type { Capability } from '#protocol'

import packageJson from '#package.json' with { type: 'json' }

/** The version of `@rblocks/native-bridge` this build ships. */
export const NATIVE_BRIDGE_VERSION = packageJson.version

/** What the native page implements; it announces them in `hello` and the site in its discovery document. */
export const PAGE_CAPABILITIES = [
  'canvas',
  'outline',
] as const satisfies readonly Capability[]
