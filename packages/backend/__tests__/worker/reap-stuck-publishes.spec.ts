import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'

import { reapStuckPublishes } from '#worker/tasks/reap-stuck-publishes.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { setup } from '../helpers/utils.js'
import {
  buildPoolHelpers,
  DEAD_JOB_STATES,
  jobAttempts,
  seedDeadJob,
} from '../helpers/worker-helpers.js'

setup()

test.each(DEAD_JOB_STATES)(
  're-enqueues a stuck publish whose job %s',
  async (_state, deadState) => {
    const id = randomUUID()
    const key = `apply-publish:${id}`
    await using owner = await openOwnerClient()
    await owner.client.query(
      `insert into app_public.publish (id, status, updated_at)
       values ($1, 'applying', now() - interval '20 minutes')`,
      [id],
    )
    await seedDeadJob(owner.client, 'applyPublish', key, deadState)

    await reapStuckPublishes({}, buildPoolHelpers(getDbPool()))

    expect(await jobAttempts(owner.client, key)).toBe(0)
  },
)
