import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import { blogPostDocumentType } from './blog-post.document'
import { pageDocumentType } from './page.document'

export const documentTypeRegistry = {
  page: pageDocumentType,
  'blog-post': blogPostDocumentType,
} satisfies DocumentTypeRegistry

export type DocumentTypeRegistryMap = typeof documentTypeRegistry
