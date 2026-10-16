import type { Task } from 'graphile-worker'

import { config } from '#config.js'

const FOREIGN_KEY_VIOLATION = '23503'

const isForeignKeyViolation = (error: unknown) =>
  error instanceof Error &&
  'code' in error &&
  error.code === FOREIGN_KEY_VIOLATION

export const pruneDocumentPublishHistory: Task<
  'pruneDocumentPublishHistory'
> = async (_payload, helpers) => {
  try {
    const { rowCount } = await helpers.query(
      `with ranked as (
         select id, document_id, created_at,
           row_number() over (partition by document_id order by created_at desc) as recency_rank,
           date_trunc('month', created_at) as month_bucket
         from app_public.document_publish_history
       ),
       month_keep as (
         select distinct on (document_id, month_bucket) id
         from ranked
         where recency_rank > $1
           and created_at > now() - ($2 || ' days')::interval
         order by document_id, month_bucket, recency_rank
       ),
       to_delete as (
         select id from ranked
         where recency_rank > $1
           and id not in (select id from month_keep)
           and id not in (
             select history_id from app_private.pending_content_restore
           )
       )
       delete from app_public.document_publish_history
       where id in (select id from to_delete)`,
      [
        config.PUBLISH_HISTORY_KEEP_RECENT,
        config.PUBLISH_HISTORY_KEEP_MONTHLY_FOR_DAYS,
      ],
    )
    helpers.logger.info(`pruneDocumentPublishHistory: deleted ${rowCount} rows`)
  } catch (error) {
    if (!isForeignKeyViolation(error)) throw error
    helpers.logger.info(
      'pruneDocumentPublishHistory: a content restore claimed a snapshot mid-prune; pruning on the next run',
    )
  }
}
