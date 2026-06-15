import type { ResolvedDocumentMeta } from '@rblocks/core/cms/static'
import type { Metadata } from 'next'

import type { DocumentTypeRegistryMap } from '@/lib/cms/document-types'

type DocumentMeta = ResolvedDocumentMeta<DocumentTypeRegistryMap>

type FieldsOf<TType extends DocumentMeta['type']> = Extract<
  DocumentMeta,
  { type: TType }
>['fields']

function pageMetadata(fields: FieldsOf<'page'>): Metadata {
  const { description, ogImageUrl, noIndex } = fields
  const metadata: Metadata = {}
  if (description) metadata.description = description
  if (description || ogImageUrl) {
    metadata.openGraph = {
      description: description || undefined,
      images: ogImageUrl ? [{ url: ogImageUrl }] : undefined,
    }
  }
  if (noIndex) metadata.robots = { index: false, follow: false }
  return metadata
}

function blogPostMetadata(fields: FieldsOf<'blog-post'>): Metadata {
  const { description, author, cover } = fields
  const image =
    cover.status === 'resolved' && cover.data && cover.input.url
      ? {
          url: cover.input.url,
          width: cover.data.width,
          height: cover.data.height,
          alt: cover.data.alt,
        }
      : undefined
  return {
    description: description || undefined,
    openGraph: {
      type: 'article',
      description: description || undefined,
      authors: author ? [author] : undefined,
      images: image ? [image] : undefined,
    },
  }
}

function mapByType(meta: DocumentMeta): Metadata {
  switch (meta.type) {
    case 'page':
      return pageMetadata(meta.fields)
    case 'blog-post':
      return blogPostMetadata(meta.fields)
  }
}

export function documentMetaToMetadata(
  meta: DocumentMeta | undefined,
  fallbackTitle?: string,
): Metadata {
  if (!meta) return {}

  const metadata = mapByType(meta)
  const title = meta.fields.title || fallbackTitle
  if (title) metadata.title = title
  return metadata
}
