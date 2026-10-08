import { AVATAR_ROUTE } from '@rblocks/core/auth-actions'
import { isUuid } from '@rblocks/core/utils/uuid'

import { config } from '#config.js'
import { isImgproxyConfigured } from '#lib/assets/imgproxy.js'
import { isStorageConfigured } from '#lib/storage/index.js'

/** Profile pictures need object storage and the image proxy. */
export function avatarsEnabled() {
  return isStorageConfigured() && isImgproxyConfigured()
}

/** The public URL of a stored profile picture id; null without one. */
export function avatarUrl(pictureId: string | null | undefined) {
  return pictureId && isUuid(pictureId)
    ? new URL(`${AVATAR_ROUTE}/${pictureId}`, config.AUTH_AUDIENCE).href
    : null
}
