import { setTimeout as sleep } from 'node:timers/promises'
import { expect, test, vi } from 'vitest'

import { config } from '#config.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { setup, signedInUser } from '../helpers/utils.js'
import {
  openWsSubscriber,
  type PublishChangedPayload,
  startWsServer,
  SUBSCRIPTION_DEADLINE_MS,
  triggerUntilMessage,
} from '../helpers/ws.js'

vi.mock('#config.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('#config.js')>()
  return { config: { ...actual.config, GRAPHQL_EXECUTION_TIMEOUT: 100 } }
})

setup()

test('a subscription older than the execution limit still delivers its events', async () => {
  const { userId, headers } = await signedInUser('subscription-timeout')
  await using server = await startWsServer()
  await using subscriber = await openWsSubscriber(
    server.port,
    Object.fromEntries(headers.entries()),
  )
  await using owner = await openOwnerClient()
  const announce = async () => {
    const { rows } = await owner.client.query<{ id: string }>(
      `insert into app_public.publish (status, created_by) values ('pending', $1) returning id`,
      [userId],
    )
    return rows[0]!.id
  }
  const stream = subscriber.subscribe<PublishChangedPayload>(
    `subscription { publishChanged { event publish { rowId status } } }`,
  )
  await triggerUntilMessage(stream.next(), announce)
  await sleep(config.GRAPHQL_EXECUTION_TIMEOUT * 2)

  const late = await announce()
  await vi.waitFor(
    async () => {
      const { payload } = await stream.next()
      expect(payload?.errors).toBeUndefined()
      expect(payload?.data?.publishChanged?.publish?.rowId).toBe(late)
    },
    { timeout: SUBSCRIPTION_DEADLINE_MS },
  )
})
