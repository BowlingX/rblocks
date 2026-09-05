import type { LinkFieldValue } from '@rblocks/core/fields'

import { DEFAULT_HOME_SLUG, documentHrefResolver } from '@rblocks/next/routing'

const resolveHref = documentHrefResolver(DEFAULT_HOME_SLUG)

export function linkHref(value?: LinkFieldValue | null) {
  return value ? resolveHref(value) : null
}

export function hrefOf(value?: LinkFieldValue | null) {
  return linkHref(value) ?? '#'
}
