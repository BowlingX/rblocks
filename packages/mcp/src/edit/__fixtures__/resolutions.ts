import type { ResolvedAsset } from '#edit/resolve-assets.js'
import type { ResolvedLink } from '#edit/resolve-links.js'

export const READY_IMAGE: ResolvedAsset = {
  id: crypto.randomUUID(),
  kind: 'image',
  width: 1920,
  height: 1330,
  thumbhash: 'abc',
}

export const READY_IMAGE_MARKER = { $asset: true, ...READY_IMAGE }

export const READY_VIDEO: ResolvedAsset = {
  id: crypto.randomUUID(),
  kind: 'video',
  width: 1280,
  height: 720,
  thumbhash: null,
}

export const PAGE_ROW = crypto.randomUUID()

export const PAGE_TARGET: ResolvedLink = {
  documentId: crypto.randomUUID(),
  slugPath: 'greek-getaway',
}

/** A well-formed id no lookup will ever answer. */
export const UNKNOWN_ID = crypto.randomUUID()
