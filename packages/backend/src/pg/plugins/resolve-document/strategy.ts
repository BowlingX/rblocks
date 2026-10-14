import type { Permission } from '@rblocks/core/cms/static'

import type { DocumentVariantContextInput } from '#gql-types.js'

export interface VariantStrategy {
  context: DocumentVariantContextInput
  published: boolean
  /** Draft reads only: inline published symbol content instead of drafts. */
  publishedSymbols: boolean
}

export function requiredPermission(strategy: VariantStrategy): Permission {
  return strategy.published ? 'content_read_published' : 'content_read'
}

export function strategyFromArgs(
  context: DocumentVariantContextInput | null | undefined,
  published: boolean | null | undefined,
  publishedSymbols: boolean | null | undefined,
): VariantStrategy {
  const live = published !== false
  return {
    context: context ?? {},
    published: live,
    publishedSymbols: !live && publishedSymbols === true,
  }
}
