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
