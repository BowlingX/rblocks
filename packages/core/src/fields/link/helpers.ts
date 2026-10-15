import { isReferenceMarker } from '#cms/reference-marker.js'

import type { LinkFieldValue } from './types.js'

export function isLinkValue(value: unknown): value is LinkFieldValue {
  return (
    isReferenceMarker(value, '$link') &&
    typeof (value as { slugPath?: unknown }).slugPath === 'string'
  )
}

export function linkMarker(
  documentId: string,
  slugPath: string,
): LinkFieldValue {
  return { $link: true, id: documentId, slugPath }
}

/** A page link to a page a document read found. */
export const documentLink = (page: {
  id: string
  tree: { slugPath: string }
}) => linkMarker(page.id, page.tree.slugPath)

/** Core's default href of a page link; integrations override it via `resolveDocumentHref`. */
export function documentHref(value: LinkFieldValue) {
  return `/${value.slugPath}`
}

export interface LinkControlOptions extends Record<string, unknown> {
  documentTypes?: readonly string[]
}

export function acceptsDocumentType(
  options: { documentTypes?: readonly string[] } | undefined,
  type: string | null | undefined,
) {
  return !options?.documentTypes || options.documentTypes.includes(type ?? '')
}
