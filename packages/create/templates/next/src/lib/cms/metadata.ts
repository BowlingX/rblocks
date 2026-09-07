import type { ResolvedDocumentMeta } from '@rblocks/core/cms/static'
import type { Metadata } from 'next'

import type { DocumentTypeRegistryMap } from '@/lib/cms/document-types'

export function documentMetaToMetadata(
  meta: ResolvedDocumentMeta<DocumentTypeRegistryMap> | undefined,
) {
  if (!meta) return {}
  const { title, description } = meta.fields
  const metadata: Metadata = {}
  if (title) metadata.title = title
  if (description) {
    metadata.description = description
    metadata.openGraph = { description }
  }
  return metadata
}
