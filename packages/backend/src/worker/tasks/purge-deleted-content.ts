import { config } from '#config.js'

import { purgeRetainedRows } from '../purge-expired.js'

export const purgeDeletedContent = purgeRetainedRows(
  'purgeDeletedContent',
  `select app_private.purge_expired_content_trash($1) as purged`,
  config.CONTENT_TRASH_RETENTION_DAYS,
  'deleted document',
)
