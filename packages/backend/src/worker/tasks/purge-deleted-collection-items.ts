import { config } from '#config.js'

import { purgeRetainedRows } from '../purge-expired.js'

export const purgeDeletedCollectionItems = purgeRetainedRows(
  'purgeDeletedCollectionItems',
  `select app_private.purge_deleted_collection_items($1) as purged`,
  config.COLLECTION_ITEM_RETENTION_DAYS,
  'deleted item',
)
