import type { Task } from 'graphile-worker'

import { config } from '#config.js'

export const purgeDeletedCollectionItems: Task<
  'purgeDeletedCollectionItems'
> = async (_payload, helpers) => {
  const { rows } = await helpers.query<{ purged: number }>(
    `select app_private.purge_deleted_collection_items($1) as purged`,
    [config.COLLECTION_ITEM_RETENTION_DAYS],
  )
  const purged = rows[0]?.purged ?? 0
  if (purged > 0) {
    helpers.logger.info(
      `purgeDeletedCollectionItems: purged ${purged} deleted item(s)`,
    )
  }
}
