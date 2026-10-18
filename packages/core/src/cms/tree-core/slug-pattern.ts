/** The shape every tree enforces: `slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'`. */
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9._~-]*[a-z0-9])?$/u

const SLUG_SEGMENT = SLUG_PATTERN.source.slice(1, -1)

/** A page's slug path: its ancestors' slugs joined by "/", or empty for the homepage. */
export const SLUG_PATH_PATTERN = new RegExp(
  `^(?:${SLUG_SEGMENT}(?:/${SLUG_SEGMENT})*)?$`,
  'u',
)

/** `SLUG_PATTERN` or empty: the homepage is the root page with an empty slug. */
export const PAGE_SLUG_PATTERN = new RegExp(`^$|${SLUG_PATTERN.source}`, 'u')
