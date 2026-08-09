import type { LinkFieldValue } from './types.js'

export function isLinkValue(value: unknown): value is LinkFieldValue {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return candidate['$link'] === true && typeof candidate['id'] === 'string'
}

export function linkMarker(
  documentId: string,
  slugPath: string,
): LinkFieldValue {
  return { $link: true, id: documentId, slugPath }
}
