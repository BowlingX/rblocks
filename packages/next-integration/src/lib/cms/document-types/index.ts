import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import { pageDocumentType } from './page.document'

export const documentTypeRegistry = {
  page: pageDocumentType,
} satisfies DocumentTypeRegistry

export type DocumentTypeRegistryMap = typeof documentTypeRegistry
