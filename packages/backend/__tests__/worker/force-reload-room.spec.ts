import { randomUUID } from 'node:crypto'
import { expect, test, vi } from 'vitest'

import type { Collaboration } from '#hocuspocus/instance.js'

import { createForceReloadRoom } from '#worker/tasks/force-reload-room.js'

import { buildPoolHelpers } from '../helpers/worker-helpers.js'

test('skips a restore that a newer one replaced', async () => {
  const openDirectConnection = vi.fn()
  const task = createForceReloadRoom({
    openDirectConnection,
  } as unknown as Collaboration)

  await task(
    {
      variantId: randomUUID(),
      documentId: randomUUID(),
      historyId: randomUUID(),
      actor: { id: 'restorer', permissions: null },
    },
    buildPoolHelpers(getDbPool()),
  )

  expect(openDirectConnection).not.toHaveBeenCalled()
})
