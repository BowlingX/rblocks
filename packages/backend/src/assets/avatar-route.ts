import type { Hono } from 'hono'
import type { Pool } from 'pg'

import { AVATAR_ROUTE } from '@rblocks/core/auth-actions'
import { isUuid } from '@rblocks/core/utils/uuid'

import { avatarImageUrl } from '#lib/assets/imgproxy.js'
import { relayImgproxy } from '#lib/assets/relay.js'
import { avatarsEnabled } from '#lib/users/avatar-url.js'

/** Serves profile pictures without a session, signing their rendition per request. */
export function registerAvatarRoute(app: Hono, pool: Pool) {
  if (!avatarsEnabled()) return

  app.get(`${AVATAR_ROUTE}/:id`, async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id)) return c.text('Not Found', 404)
    const { rows } = await pool.query<{ storage_key: string | null }>(
      'select app_private.avatar_storage_key($1) as storage_key',
      [id],
    )
    const storageKey = rows[0]?.storage_key
    if (!storageKey) return c.text('Not Found', 404)
    return relayImgproxy(avatarImageUrl(storageKey), {
      ifNoneMatch: c.req.header('if-none-match'),
      cacheControl: 'public, max-age=3600',
      fallbackContentType: 'image/webp',
    })
  })
}
