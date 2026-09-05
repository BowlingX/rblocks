import type { WorkspaceConfigValue } from '@rblocks/core/app'

export type DocumentHrefResolver = NonNullable<
  WorkspaceConfigValue['resolveDocumentHref']
>

export const DEFAULT_HOME_SLUG = 'index'

export function slugPathOf(homeSlug: string, segments?: readonly string[]) {
  return `/${segments?.length ? segments.join('/') : homeSlug}`
}

export function documentHrefResolver(homeSlug: string): DocumentHrefResolver {
  return (value) => {
    if (!value) return null
    return value.slugPath === homeSlug ? '/' : `/${value.slugPath}`
  }
}
