import type { ResolvedAsset } from '../resolve-assets.js'
import type { ResolvedLink } from '../resolve-links.js'

export const READY_IMAGE: ResolvedAsset = {
  id: '019f9fff-3882-703d-9ffe-f91cf3decf2a',
  kind: 'image',
  width: 1920,
  height: 1330,
  thumbhash: 'abc',
}

export const READY_IMAGE_MARKER = { $asset: true, ...READY_IMAGE }

export const READY_VIDEO: ResolvedAsset = {
  id: '019f9fff-380d-7b8c-8c9b-3a474a93c567',
  kind: 'video',
  width: 1280,
  height: 720,
  thumbhash: null,
}

export const PAGE_ROW = '019fa003-06b5-7f93-8feb-6538453c17f7'

export const PAGE_TARGET: ResolvedLink = {
  documentId: '2d9985a9-00fb-4e66-8ee6-1dfdb9ec2247',
  slugPath: 'greek-getaway',
}
