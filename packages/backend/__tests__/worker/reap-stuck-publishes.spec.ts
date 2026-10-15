import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'

import { reapStuckPublishes } from '#worker/tasks/reap-stuck-publishes.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { setup } from '../helpers/utils.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

setup()

test('re-enqueues a stuck publish whose previous job permanently failed', async () => {
  const id = randomUUID()
  const key = `apply-publish:${id}`
  await using owner = await openOwnerClient()
  await owner.client.query(
    `insert into app_public.publish (id, status, updated_at)
     values ($1, 'applying', now() - interval '20 minutes')`,
    [id],
  )
  await owner.client.query(
    `select graphile_worker.add_job('applyPublish', json_build_object('publishId', $1::text),
       job_key => $2, max_attempts => 3)`,
    [id, key],
  )
  await owner.client.query(
    `update graphile_worker._private_jobs set attempts = max_attempts where key = $1`,
    [key],
  )

  await reapStuckPublishes({}, buildPoolHelpers(getDbPool()))

  const { rows } = await owner.client.query<{ attempts: number }>(
    `select attempts from graphile_worker.jobs where key = $1`,
    [key],
  )
  expect(rows[0]?.attempts).toBe(0)
})
