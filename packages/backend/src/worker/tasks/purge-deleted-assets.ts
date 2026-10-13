import { config } from '#config.js'

import { purgeRetainedRows } from '../purge-expired.js'

// Row deletion and cleanup-job enqueue happen in one statement so a re-link
// racing the purge keeps its asset (the delete re-checks deleted_at) and a
// crash cannot separate row removal from object cleanup.
export const purgeDeletedAssets = purgeRetainedRows(
  'purgeDeletedAssets',
  `with victims as (
     delete from app_public.asset
     where deleted_at is not null
       and deleted_at < now() - make_interval(days => $1)
     returning storage_key
   ), enqueued as (
     select graphile_worker.add_job(
       'deleteAssetObjects',
       json_build_object('keys', (select json_agg(storage_key) from victims)),
       max_attempts => 10
     )
     where exists (select 1 from victims)
   )
   select (select count(*) from victims)::int as purged,
          (select count(*) from enqueued)::int as jobs`,
  config.ASSET_TRASH_RETENTION_DAYS,
  'soft-deleted asset',
)
