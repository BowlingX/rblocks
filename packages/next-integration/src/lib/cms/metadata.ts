import type { ResolvedDocumentMeta } from '@rblocks/core/cms/static'
import type { DocumentMetadataContext } from '@rblocks/next'
import type { Metadata } from 'next'

import type { DocumentTypeRegistryMap } from '@/lib/cms/document-types'

type DocumentMeta = ResolvedDocumentMeta<DocumentTypeRegistryMap>

export type FieldsOf<TType extends DocumentMeta['type']> = Extract<
  DocumentMeta,
  { type: TType }
>['fields']

function pageMetadata(fields: FieldsOf<'page'>) {
  const { description, ogImageUrl, noIndex } = fields
  const metadata: Metadata = {}
  if (description) metadata.description = description
  if (description || ogImageUrl) {
    metadata.openGraph = {
      description: description || undefined,
      images: ogImageUrl?.data?.src
        ? [{ url: ogImageUrl.data?.src }]
        : undefined,
    }
  }
  if (noIndex) metadata.robots = { index: false, follow: false }
  return metadata
}

export function documentMetaToMetadata(
  meta: DocumentMeta | undefined,
  { fallbackTitle }: DocumentMetadataContext,
) {
  if (!meta) return {}

  const metadata = pageMetadata(meta.fields)
  const title = meta.fields.title || fallbackTitle
  if (title) metadata.title = title
  return metadata
}
