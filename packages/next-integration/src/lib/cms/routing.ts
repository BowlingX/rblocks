import type { LinkFieldValue } from '@rblocks/core/fields'

import { documentHref } from '@rblocks/next/routing'

export function linkHref(value?: LinkFieldValue | null) {
  return value ? documentHref(value) : null
}

export function hrefOf(value?: LinkFieldValue | null) {
  return linkHref(value) ?? '#'
}
