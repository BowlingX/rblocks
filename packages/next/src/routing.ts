import type { WorkspaceConfigValue } from '@rblocks/core/app'

export type DocumentHrefResolver = NonNullable<
  WorkspaceConfigValue['resolveDocumentHref']
>

export function slugPathOf(segments?: readonly string[]) {
  return `/${segments?.join('/') ?? ''}`
}

export { documentHref } from '@rblocks/core/fields'
