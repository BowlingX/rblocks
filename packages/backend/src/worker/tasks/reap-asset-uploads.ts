import type { JobHelpers, Task } from 'graphile-worker'

import { getStorage } from '#lib/storage/index.js'

const STUCK_THRESHOLD = '15 minutes'

interface StaleUploadRow {
  asset_id: string
  multipart_upload_id: string | null
  storage_key: string
}

async function expireUpload(helpers: JobHelpers, row: StaleUploadRow) {
  if (row.multipart_upload_id) {
    await getStorage().abortMultipartUpload(
      row.storage_key,
      row.multipart_upload_id,
    )
  }
  await helpers.query(`select app_private.expire_asset_upload_internal($1)`, [
    row.asset_id,
  ])
}

export const reapAssetUploads: Task<'reapAssetUploads'> = async (
  _payload,
  helpers,
) => {
  await helpers.query(
    `delete from app_public.user_asset where state = 'pending' and expires_at < now()`,
  )

  const { rows: stale } = await helpers.query<StaleUploadRow>(
    `select u.asset_id, u.multipart_upload_id, a.storage_key
     from app_private.asset_upload u
     join app_public.asset a on a.id = u.asset_id
     where u.expires_at < now() and a.state = 'pending'`,
  )

  await Promise.all(stale.map((row) => expireUpload(helpers, row)))

  if (stale.length > 0) {
    helpers.logger.warn(
      `reapAssetUploads: expired ${stale.length} stale upload(s): ${stale
        .map((row) => row.asset_id)
        .join(', ')}`,
    )
  }

  const { rows: stuck } = await helpers.query<{ id: string }>(
    `select a.id
     from app_public.asset a
     where a.state in ('uploaded', 'processing')
       and a.updated_at < now() - interval '${STUCK_THRESHOLD}'
       and not exists (
         select 1 from graphile_worker.jobs j
         where j.task_identifier = 'processAsset'
           and j.key = 'process-asset:' || a.id::text
           and app_private.job_is_live(j.locked_at, j.attempts, j.max_attempts)
       )`,
  )

  if (stuck.length === 0) return

  await helpers.addJobs(
    stuck.map(({ id }) => ({
      identifier: 'processAsset',
      payload: { assetId: id },
      jobKey: `process-asset:${id}`,
      maxAttempts: 3,
      queueName: 'assets',
    })),
  )

  helpers.logger.warn(
    `reapAssetUploads: re-enqueued ${stuck.length} stuck asset(s): ${stuck
      .map((row) => row.id)
      .join(', ')}`,
  )
}
