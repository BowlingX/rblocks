import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { byOrderIndexDesc } from '#cms/document-variants/variant-order.js'

export type WorkspaceKind = 'document' | 'symbol' | 'template'

export interface WorkspaceTarget {
  treeRowId: string
  kind: WorkspaceKind
}

/** A tree node opened in one of its document's variants; the variant id names the collaboration room. */
export interface DocumentTarget extends WorkspaceTarget {
  documentId: string
  variantId: string
}

interface ResolveVariantArgs {
  documentId: string | null
  variantId: string | null
  defaultVariantIdFromDb: string | null
  variants: DocumentVariantData[]
  activeVariant: DocumentVariantData | null
  loading: boolean
}

/** The variant to open: the requested one once the list confirms it, else the node's default, else the newest. */
export function resolveVariantId({
  documentId,
  variantId,
  defaultVariantIdFromDb,
  variants,
  activeVariant,
  loading,
}: ResolveVariantArgs) {
  if (!documentId) return null
  if (loading || variants.length === 0) {
    if (variantId && variantId !== defaultVariantIdFromDb) return null
    return defaultVariantIdFromDb
  }
  if (activeVariant) return variantId
  const preferred = variants.find((v) => v.rowId === defaultVariantIdFromDb)
  const fallback = preferred ?? variants.toSorted(byOrderIndexDesc)[0]
  return fallback?.rowId ?? null
}
