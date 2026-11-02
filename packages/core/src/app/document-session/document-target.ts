import type {
  DocumentTarget,
  WorkspaceKind,
} from '#app/routes/editor/workspace-path.js'
import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { byOrderIndexDesc } from '#cms/document-variants'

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

interface TargetParts {
  treeRowId: string | null
  kind: WorkspaceKind | null
  documentId: string | null
  variantId: string | null
}

/** A target once every part is known; null while any is still missing. */
export function documentTarget({
  treeRowId,
  kind,
  documentId,
  variantId,
}: TargetParts): DocumentTarget | null {
  if (!treeRowId || !kind || !documentId || !variantId) return null
  return { treeRowId, kind, documentId, variantId }
}
