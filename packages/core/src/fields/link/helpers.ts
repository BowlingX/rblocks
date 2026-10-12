import { isReferenceMarker } from '#cms/reference-marker.js'

import type { LinkFieldValue } from './types.js'

export function isLinkValue(value: unknown): value is LinkFieldValue {
  return isReferenceMarker(value, '$link')
}

export function linkMarker(
  documentId: string,
  slugPath: string,
): LinkFieldValue {
  return { $link: true, id: documentId, slugPath }
}

/** Core's default href of a page link; integrations override it via `resolveDocumentHref`. */
export function documentHref(value: LinkFieldValue) {
  return `/${value.slugPath}`
}

/** Options of the link controls: `link({ documentType })` limits them to pages of these types. */
export interface LinkControlOptions extends Record<string, unknown> {
  documentTypes?: readonly string[]
}

/** Whether a page of `type` may be linked from a field with these options. */
export function acceptsDocumentType(
  options: { documentTypes?: readonly string[] } | undefined,
  type: string | null | undefined,
) {
  return !options?.documentTypes || options.documentTypes.includes(type ?? '')
}
