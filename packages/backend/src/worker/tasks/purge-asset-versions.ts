import { config } from '#config.js'

import { purgeRetainedRows } from '../purge-expired.js'

export const purgeAssetVersions = purgeRetainedRows(
  'purgeAssetVersions',
  `select app_private.purge_asset_versions($1) as purged`,
  config.ASSET_VERSION_RETENTION_DAYS,
  'replaced asset version',
)
