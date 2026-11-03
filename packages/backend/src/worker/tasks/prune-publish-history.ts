import type { Task } from 'graphile-worker'

import { config } from '#config.js'
import { pgErrorField } from '#lib/pg-error.js'

const FOREIGN_KEY_VIOLATION = '23503'

const isForeignKeyViolation = (error: unknown) =>
  pgErrorField(error, 'code') === FOREIGN_KEY_VIOLATION

export const prunePublishHistory: Task<'prunePublishHistory'> = async (
  _payload,
  helpers,
) => {
  try {
    const prune = async (fn: string) => {
      const { rows } = await helpers.query<{ deleted: string }>(
        `select app_private.${fn}($1, $2) as deleted`,
        [
          config.PUBLISH_HISTORY_KEEP_RECENT,
          config.PUBLISH_HISTORY_KEEP_MONTHLY_FOR_DAYS,
        ],
      )
      return rows[0]!.deleted
    }
    const items = await prune('prune_collection_item_history')
    const documents = await prune('prune_document_publish_history')
    helpers.logger.info(
      `prunePublishHistory: deleted ${documents} document and ${items} item entries`,
    )
  } catch (error) {
    if (!isForeignKeyViolation(error)) throw error
    helpers.logger.info(
      'prunePublishHistory: a content restore claimed a snapshot mid-prune; pruning on the next run',
    )
  }
}
