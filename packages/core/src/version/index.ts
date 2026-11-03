import packageJson from '#package.json' with { type: 'json' }

/** The version of `@rblocks/core` this build ships. */
export const CORE_VERSION = packageJson.version
