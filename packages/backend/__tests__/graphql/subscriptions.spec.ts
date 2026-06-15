import { setTimeout as sleep } from 'node:timers/promises'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import {
  createTestUser,
  loginTestUser,
  openOwnerClient,
  setUserRole,
  setup,
} from '../helpers/utils.js'
import {
  expectPublishCreateEvent,
  openWsSubscriber,
  startWsServer,
  type PublishChangedPayload,
  type SubscriptionMessage,
  type WsTestServer,
} from '../helpers/ws.js'

setup()

describe('GraphQL subscriptions end-to-end', () => {
  let serverHandle: WsTestServer
  let publisherCookie: string
  let userCookie: string

  beforeAll(async () => {
    serverHandle = await startWsServer()

    const pub = await createTestUser('subs-pub@test.com')
    await setUserRole(pub.id, 'publisher')
    const login = await loginTestUser(pub.id)
    const cookie = login.headers.get('cookie')
    if (!cookie) throw new Error('login did not return cookie')
    publisherCookie = cookie

    const plain = await createTestUser('subs-user@test.com')
    const plainLogin = await loginTestUser(plain.id)
    const plainCookie = plainLogin.headers.get('cookie')
    if (!plainCookie) throw new Error('plain login did not return cookie')
    userCookie = plainCookie
  })

  afterAll(async () => {
    await using handle = await openOwnerClient()
    await handle.client.query(
      `delete from app_auth."user" where email = 'subs-pub@test.com'`,
    )
    await serverHandle[Symbol.asyncDispose]()
  }, 30_000)

  test('publishChanged delivers events with a non-null publish field for authed subscribers', async () => {
    const { message } = await expectPublishCreateEvent(
      serverHandle.port,
      { Cookie: publisherCookie },
      'subs-trigger',
    )
    // The critical assertion: with ws-context auth wired up, the row resolves.
    expect(message.payload?.data?.publishChanged?.publish).not.toBeNull()
    expect(message.payload?.data?.publishChanged?.publish?.status).toBe(
      'pending',
    )
  })

  test('publishChanged rejects a plain user lacking publish_read', async () => {
    await using subscriber = await openWsSubscriber(serverHandle.port, {
      Cookie: userCookie,
    })
    const stream = subscriber.subscribe<PublishChangedPayload>(
      `subscription { publishChanged { event publish { rowId status } } }`,
    )

    const msg = await Promise.race([
      stream.next(),
      sleep(2000).then(() => {
        throw new Error('timeout waiting for error')
      }) as Promise<SubscriptionMessage<PublishChangedPayload>>,
    ])

    expect(['error', 'next']).toContain(msg.type)
    const errors = msg.payload?.errors as { message?: string }[] | undefined
    expect(errors?.[0]?.message).toMatch(/Authentication required/iu)
  })

  test('publishChanged rejects anonymous subscribers before any event leaks', async () => {
    await using subscriber = await openWsSubscriber(serverHandle.port, {})
    const stream = subscriber.subscribe<PublishChangedPayload>(
      `subscription { publishChanged { event publish { rowId status } } }`,
    )

    const msg = await Promise.race([
      stream.next(),
      sleep(2000).then(() => {
        throw new Error('timeout waiting for error')
      }) as Promise<SubscriptionMessage<PublishChangedPayload>>,
    ])

    expect(['error', 'next']).toContain(msg.type)
    const errors =
      msg.type === 'error'
        ? (msg.payload?.errors as { message?: string }[] | undefined)
        : (msg.payload?.errors as { message?: string }[] | undefined)
    expect(errors?.[0]?.message).toMatch(/Authentication required/iu)
  })

  test('documentVariantChangedForDocument rejects anonymous subscribers', async () => {
    await using subscriber = await openWsSubscriber(serverHandle.port, {})
    const stream = subscriber.subscribe(
      `subscription Sub($documentId: UUID!) {
        documentVariantChangedForDocument(documentId: $documentId) {
          event
          variant { rowId }
        }
      }`,
      { documentId: '00000000-0000-0000-0000-000000000000' },
    )

    const msg = await Promise.race([
      stream.next(),
      sleep(2000).then(() => {
        throw new Error('timeout waiting for error')
      }) as Promise<SubscriptionMessage>,
    ])

    expect(['error', 'next']).toContain(msg.type)
    const errors = msg.payload?.errors as { message?: string }[] | undefined
    expect(errors?.[0]?.message).toMatch(/Authentication required/iu)
  })
})
