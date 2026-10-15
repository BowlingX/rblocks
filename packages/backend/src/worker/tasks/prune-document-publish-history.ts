import type { Task } from 'graphile-worker'

import { config } from '#config.js'

export const pruneDocumentPublishHistory: Task<
  'pruneDocumentPublishHistory'
> = async (_payload, helpers) => {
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
           select (j.payload->>'historyId')::uuid
           from graphile_worker._private_jobs j
           join graphile_worker._private_tasks t on t.id = j.task_id
           where t.identifier = 'forceReloadRoom'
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
}
