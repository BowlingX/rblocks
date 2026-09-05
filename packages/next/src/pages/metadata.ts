import type { ResolvedDocumentMeta } from '@rblocks/core/cms/static'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type { Metadata } from 'next'

export interface DocumentMetadataContext {
  slug: string
  fallbackTitle: string | undefined
}

export type DocumentMetadataMapper<TDocs extends DocumentTypeRegistry> = (
  meta: ResolvedDocumentMeta<TDocs> | undefined,
  context: DocumentMetadataContext,
) => Metadata

function present(value: unknown) {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}

export function defaultDocumentMetadata<TDocs extends DocumentTypeRegistry>(
  meta: ResolvedDocumentMeta<TDocs> | undefined,
  { fallbackTitle }: DocumentMetadataContext,
): Metadata {
  const fields: Record<string, unknown> =
    (meta as { fields?: Record<string, unknown> } | undefined)?.fields ?? {}
  const title = present(fields['title']) ?? fallbackTitle
  const description = present(fields['description'])
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
  }
}
