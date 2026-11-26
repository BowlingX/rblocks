import { config } from '#config.js'

import { purgeRetainedRows } from '../purge-expired.js'

export const purgeDeletedAssets = purgeRetainedRows(
  'purgeDeletedAssets',
  `select app_private.purge_assets(null, now() - make_interval(days => $1)) as purged`,
  config.ASSET_TRASH_RETENTION_DAYS,
  'soft-deleted asset',
)
