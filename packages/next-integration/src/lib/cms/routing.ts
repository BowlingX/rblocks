import type { LinkFieldValue } from '@rblocks/core/fields'

export const HOME_SLUG = 'index'

export const HOME_SLUG_PATH = `/${HOME_SLUG}`

export function slugPathFromSegments(segments?: string[]) {
  return `/${segments?.length ? segments.join('/') : HOME_SLUG}`
}

export function linkHref(value?: LinkFieldValue | null) {
  if (!value) return null
  if (value.slugPath === HOME_SLUG) return '/'
  return `/${value.slugPath}`
}

export function hrefOf(value?: LinkFieldValue | null) {
  return linkHref(value) ?? '#'
}
