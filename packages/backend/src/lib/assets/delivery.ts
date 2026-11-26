import {
  DEFAULT_ASSET_PROXY_BASE,
  assetDownloadUrl,
} from '@rblocks/core/cms/assets'

import { isStorageConfigured } from '../storage/index.js'

const DOWNLOADABLE_STATES = new Set(['uploaded', 'processing', 'ready'])

export function isReadyImage(state: string, category: string) {
  return state === 'ready' && category === 'image'
}

/** The ETag as `v` makes the URL new once the file is replaced, so caches of the old file miss. */
export function toDownloadUrl(
  origin: string | null | undefined,
  id: string,
  state: string,
  etag: string | null,
) {
  return origin && isStorageConfigured() && DOWNLOADABLE_STATES.has(state)
    ? assetDownloadUrl(
        id,
        `${origin}${DEFAULT_ASSET_PROXY_BASE}`,
        etag?.replaceAll('"', ''),
      )
    : null
}

export function toVersionDownloadUrl(
  origin: string | null | undefined,
  assetId: string,
  versionId: string,
) {
  return origin && isStorageConfigured()
    ? `${origin}${DEFAULT_ASSET_PROXY_BASE}/${assetId}/versions/${versionId}/download`
    : null
}
