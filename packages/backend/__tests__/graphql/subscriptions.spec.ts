import { scopesForPermissions } from '@rblocks/core/auth-actions'
import { setTimeout as sleep } from 'node:timers/promises'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { openOwnerClient } from '../helpers/pg-session.js'
import {
  createTestUser,
  loginTestUser,
  revokeUserSessions,
  serviceBearerHeaders,
  setUserRole,
  setup,
  signedInUser,
} from '../helpers/utils.js'
import {
  banAndRevalidate,
  expectPublishCreateEvent,
  openWsSubscriber,
  startWsServer,
  SUBSCRIPTION_DEADLINE_MS,
  triggerUntilMessage,
  untilRevalidating,
  upgradeOutcome,
  useFakeIntervals,
  type SubscriptionMessage,
  type WsTestServer,
} from '../helpers/ws.js'

setup()

type OwnerClient = Awaited<ReturnType<typeof openOwnerClient>>

function nextWithin<T>(stream: {
  next(): Promise<SubscriptionMessage<T>>
}): Promise<SubscriptionMessage<T>> {
  return Promise.race([
    stream.next(),
    sleep(SUBSCRIPTION_DEADLINE_MS).then(() => {
      throw new Error('timeout waiting for subscription message')
    }) as Promise<SubscriptionMessage<T>>,
  ])
}

describe('GraphQL subscriptions end-to-end', () => {
  let serverHandle: WsTestServer
  let publisherCookie: string
  let userCookie: string

  async function expectSubscriptionRejected(
    upgradeHeaders: Record<string, string>,
    query: string,
    variables?: Record<string, unknown>,
  ) {
    await using subscriber = await openWsSubscriber(
      serverHandle.port,
      upgradeHeaders,
    )
    const stream = subscriber.subscribe(query, variables)
    const msg = await nextWithin(stream)

    expect(['error', 'next']).toContain(msg.type)
    const errors = msg.payload?.errors as { message?: string }[] | undefined
    expect(errors?.[0]?.message).toMatch(/Authentication required/iu)
  }

  async function withDocument(
    run: (owner: OwnerClient, documentId: string) => Promise<void>,
  ) {
    await using owner = await openOwnerClient()
    const {
      rows: [doc],
    } = await owner.client.query<{ id: string }>(
      `insert into app_public.document default values returning id`,
    )
    const documentId = doc!.id
    try {
      await run(owner, documentId)
    } finally {
      await owner.client.query(
        `delete from app_public.document where id = $1`,
        [documentId],
      )
    }
  }

  async function expectScopedOnly(
    documentId: string,
    headers: Record<string, string>,
    event: string,
    trigger: () => Promise<unknown>,
  ) {
    await using subscriber = await openWsSubscriber(serverHandle.port, headers)
    const globalStream = subscriber.subscribe<{
      documentVariantChanged: { event: string } | null
    }>(`subscription { documentVariantChanged { event } }`)
    const scopedStream = subscriber.subscribe<{
      documentVariantChangedForDocument: { event: string } | null
    }>(
      `subscription Sub($documentId: UUID!) {
        documentVariantChangedForDocument(documentId: $documentId) { event }
      }`,
      { documentId },
    )
    const globalMessage = globalStream.next()
    const scopedMsg = await triggerUntilMessage(scopedStream.next(), trigger)
    expect(
      scopedMsg.payload?.data?.documentVariantChangedForDocument?.event,
    ).toBe(event)

    const globalOutcome = await Promise.race([
      globalMessage.then(() => 'delivered' as const),
      sleep(1_000).then(() => 'silent' as const),
    ])
    expect(globalOutcome).toBe('silent')
  }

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

  test('closes a subscription socket on its periodic check once its user is banned', async () => {
    const revoked = await signedInUser('subs-revoked')
    useFakeIntervals()
    await using subscriber = await openWsSubscriber(serverHandle.port, {
      Cookie: revoked.headers.get('cookie') ?? '',
    })
    const next = subscriber
      .subscribe(`subscription { publishChanged { event } }`)
      .next()
    await banAndRevalidate(revoked.userId)
    await expect(next).rejects.toMatchObject({ code: 4403 })
  })

  test('closes a subscription socket as soon as its session ends, before the next check', async () => {
    const signedOut = await signedInUser('subs-signed-out')
    useFakeIntervals()
    await using subscriber = await openWsSubscriber(serverHandle.port, {
      Cookie: signedOut.headers.get('cookie') ?? '',
    })
    const next = subscriber
      .subscribe(`subscription { publishChanged { event } }`)
      .next()
    await untilRevalidating()
    await revokeUserSessions(signedOut.userId)
    await expect(next).rejects.toMatchObject({ code: 4403 })
  })

  test('refuses a cookie upgrade from an untrusted origin', async () => {
    expect(
      await upgradeOutcome(
        serverHandle.port,
        { cookie: userCookie, origin: 'https://evil.example' },
        '/api/graphql',
      ),
    ).toContain('403')
  })

  test('publishChanged delivers events with a non-null publish field for authed subscribers', async () => {
    const { message } = await expectPublishCreateEvent(
      serverHandle.port,
      { Cookie: publisherCookie },
      'subs-trigger',
    )
    // A null row here means ws-context auth is not wired up (hidden by RLS).
    expect(message.payload?.data?.publishChanged?.publish).not.toBeNull()
    expect(message.payload?.data?.publishChanged?.publish?.status).toBe(
      'pending',
    )
  })

  test('publishChanged delivers events to a plain user (writers watch the shared queue)', async () => {
    const { message } = await expectPublishCreateEvent(
      serverHandle.port,
      { Cookie: userCookie },
      'subs-user-trigger',
    )
    expect(message.payload?.data?.publishChanged?.publish).not.toBeNull()
  })

  test('publishChanged rejects anonymous subscribers before any event leaks', async () => {
    await expectSubscriptionRejected(
      {},
      `subscription { publishChanged { event publish { rowId status } } }`,
    )
  })

  test('variant channels deliver hydrated events to a published-only bearer subscriber (global + scoped)', async () => {
    type VariantChangedPayload = {
      documentVariantChanged: {
        event: string
        id: string
        variant: {
          rowId: string
          affectedSlugPaths: (string | null)[] | null
          affectedSymbolId: string | null
        } | null
      } | null
    }
    type ScopedVariantChangedPayload = {
      documentVariantChangedForDocument: {
        event: string
        id: string
        variant: { rowId: string } | null
      } | null
    }

    const headers = await serviceBearerHeaders()
    await using owner = await openOwnerClient()
    const {
      rows: [doc],
    } = await owner.client.query<{ id: string }>(
      `insert into app_public.document default values returning id`,
    )
    const documentId = doc!.id

    try {
      await owner.client.query(
        `insert into app_public.document_variant (id, document_id, display_name, data, status)
         values ($1, $1, 'WS Test', ''::bytea, 'published')`,
        [documentId],
      )

      await using subscriber = await openWsSubscriber(
        serverHandle.port,
        headers,
      )
      const globalStream = subscriber.subscribe<VariantChangedPayload>(
        `subscription {
          documentVariantChanged {
            event
            id
            variant { rowId affectedSlugPaths affectedSymbolId }
          }
        }`,
      )
      const scopedStream = subscriber.subscribe<ScopedVariantChangedPayload>(
        `subscription Sub($documentId: UUID!) {
          documentVariantChangedForDocument(documentId: $documentId) {
            event
            id
            variant { rowId }
          }
        }`,
        { documentId },
      )
      const [globalMsg, scopedMsg] = await triggerUntilMessage(
        Promise.all([globalStream.next(), scopedStream.next()]),
        () =>
          owner.client.query(
            `update app_public.document_variant set order_index = 'x0' where id = $1`,
            [documentId],
          ),
      )

      expect(globalMsg.type).toBe('next')
      const payload = globalMsg.payload?.data?.documentVariantChanged
      expect(payload?.event).toBe('update')
      expect(payload?.id).toBe(documentId)
      expect(payload?.variant?.rowId).toBe(documentId)

      expect(scopedMsg.type).toBe('next')
      const scoped = scopedMsg.payload?.data?.documentVariantChangedForDocument
      expect(scoped?.event).toBe('update')
      expect(scoped?.variant?.rowId).toBe(documentId)
    } finally {
      await owner.client.query(
        `delete from app_public.document where id = $1`,
        [documentId],
      )
    }
  })

  test('a status write reaches the doc-scoped channel only', async () => {
    const headers = await serviceBearerHeaders()
    await withDocument(async (owner, documentId) => {
      await owner.client.query(
        `insert into app_public.document_variant (id, document_id, display_name, data, status)
         values ($1, $1, 'WS Status', ''::bytea, 'published')`,
        [documentId],
      )
      await expectScopedOnly(documentId, headers, 'update', () =>
        owner.client.query(
          `update app_public.document_variant set status = 'draft' where id = $1`,
          [documentId],
        ),
      )
    })
  })

  test('a draft-only variant never reaches the global channel', async () => {
    const headers = await serviceBearerHeaders()
    await withDocument(async (owner, documentId) => {
      await expectScopedOnly(documentId, headers, 'create', () =>
        owner.client.query(
          `insert into app_public.document_variant (document_id, display_name, data)
           values ($1, 'Draft', ''::bytea)`,
          [documentId],
        ),
      )
    })
  })

  test('documentVariantChanged rejects anonymous subscribers', async () => {
    await expectSubscriptionRejected(
      {},
      `subscription { documentVariantChanged { event id } }`,
    )
  })

  test('documentVariantChangedForDocument rejects anonymous subscribers', async () => {
    await expectSubscriptionRejected(
      {},
      `subscription Sub($documentId: UUID!) {
        documentVariantChangedForDocument(documentId: $documentId) {
          event
          variant { rowId }
        }
      }`,
      { documentId: '00000000-0000-0000-0000-000000000000' },
    )
  })

  test('assetChanged delivers events with a resolved asset row (global + by id)', async () => {
    type AssetChangedPayload = {
      assetChanged: {
        event: string
        id: string
        asset: { rowId: string; state: string } | null
      } | null
    }
    type ScopedAssetChangedPayload = {
      assetChangedById: {
        event: string
        id: string
        asset: { rowId: string; state: string } | null
      } | null
    }

    const assetId = crypto.randomUUID()
    await using owner = await openOwnerClient()

    try {
      await using subscriber = await openWsSubscriber(serverHandle.port, {
        Cookie: userCookie,
      })
      const globalStream = subscriber.subscribe<AssetChangedPayload>(
        `subscription { assetChanged { event id asset { rowId state } } }`,
      )
      const scopedStream = subscriber.subscribe<ScopedAssetChangedPayload>(
        `subscription Sub($assetId: UUID!) {
          assetChangedById(assetId: $assetId) { event id asset { rowId state } }
        }`,
        { assetId },
      )
      // Retries after the initial insert re-touch the row, so a subscriber
      // whose LISTEN missed the create sees an update event instead.
      let inserted = false
      const [globalMsg, scopedMsg] = await triggerUntilMessage(
        Promise.all([globalStream.next(), scopedStream.next()]),
        async () => {
          if (inserted) {
            await owner.client.query(
              `update app_public.asset set alt_text = 'touched' where id = $1`,
              [assetId],
            )
            return
          }
          await owner.client.query(
            `insert into app_public.asset (id, storage_key, content_type, category, original_filename)
             values ($1, $2, 'image/png', 'image', 'sub-test.png')`,
            [assetId, `test/${assetId}.png`],
          )
          inserted = true
        },
      )

      expect(globalMsg.type).toBe('next')
      const payload = globalMsg.payload?.data?.assetChanged
      expect(['create', 'update']).toContain(payload?.event)
      expect(payload?.asset).toMatchObject({ rowId: assetId, state: 'pending' })

      expect(scopedMsg.type).toBe('next')
      expect(scopedMsg.payload?.data?.assetChangedById?.asset?.rowId).toBe(
        assetId,
      )
    } finally {
      await owner.client.query(`delete from app_public.asset where id = $1`, [
        assetId,
      ])
    }
  })

  test('a client-credentials token receives assetChanged ids of published assets only, with the asset row hidden', () =>
    withDocument(async (owner, documentId) => {
      type AssetChangedPayload = {
        assetChanged: {
          event: string
          id: string
          asset: { rowId: string } | null
        } | null
      }

      const unpublishedId = crypto.randomUUID()
      const publishedId = crypto.randomUUID()
      const headers = await serviceBearerHeaders()

      try {
        await owner.client.query(
          `insert into app_public.asset (id, storage_key, content_type, category, original_filename)
           select id, 'test/' || id || '.png', 'image/png', 'image', 'machine-sub.png'
           from unnest($1::uuid[]) id`,
          [[unpublishedId, publishedId]],
        )
        await owner.client.query(
          `insert into app_public.document_variant (id, document_id, display_name, data)
           values ($1, $1, 'Default', '')`,
          [documentId],
        )
        await owner.client.query(
          `insert into app_public.content_ref (variant_id, kind, asset_id, in_published)
           values ($1, 'asset', $2, true)`,
          [documentId, publishedId],
        )

        await using subscriber = await openWsSubscriber(
          serverHandle.port,
          headers,
        )
        const stream = subscriber.subscribe<AssetChangedPayload>(
          `subscription { assetChanged { event id asset { rowId } } }`,
        )
        const touch = (id: string) =>
          owner.client.query(
            `update app_public.asset set alt_text = 'touched' where id = $1`,
            [id],
          )
        const msg = await triggerUntilMessage(stream.next(), async () => {
          await touch(unpublishedId)
          await touch(publishedId)
        })

        expect(msg.type).toBe('next')
        expect(msg.payload?.data?.assetChanged).toEqual({
          event: 'update',
          id: publishedId,
          asset: null,
        })
      } finally {
        await owner.client.query(
          `delete from app_public.asset where id = any($1::uuid[])`,
          [[unpublishedId, publishedId]],
        )
      }
    }))

  test('collectionChanged names the changed items only of collections the subscriber may read', async () => {
    type CollectionChangedPayload = {
      collectionChanged: {
        id: string
        collection: { name: string } | null
        itemIds: string[] | null
      } | null
    }
    const itemId = crypto.randomUUID()
    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query<{ id: string; name: string }>(
      `insert into app_public.collection (name, title_field, publishable, public_read, sortable, spec)
       values ('subs-public', 'title', false, true, false, '{}'), ('subs-private', 'title', false, false, false, '{}')
       returning id, name`,
    )
    const ids = Object.fromEntries(rows.map((row) => [row.name, row.id]))
    try {
      await using subscriber = await openWsSubscriber(
        serverHandle.port,
        await serviceBearerHeaders(),
      )
      const stream = subscriber.subscribe<CollectionChangedPayload>(
        `subscription { collectionChanged { id collection { name } itemIds } }`,
      )
      const notifyBoth = () =>
        owner.client.query(
          `select app_private.notify_collection_changed(id, array[$1::uuid])
           from unnest($2::uuid[]) id`,
          [itemId, [ids['subs-private'], ids['subs-public']]],
        )
      const seen = new Map<string, unknown>()
      while (seen.size < 2) {
        // oxlint-disable-next-line no-await-in-loop
        const msg = await triggerUntilMessage(stream.next(), notifyBoth)
        const payload = msg.payload?.data?.collectionChanged
        if (payload) seen.set(payload.id, payload)
      }
      expect(seen.get(ids['subs-public']!)).toEqual({
        id: ids['subs-public'],
        collection: { name: 'subs-public' },
        itemIds: [itemId],
      })
      expect(seen.get(ids['subs-private']!)).toEqual({
        id: ids['subs-private'],
        collection: null,
        itemIds: null,
      })
    } finally {
      await owner.client.query(
        `delete from app_public.collection where id = any($1::uuid[])`,
        [Object.values(ids)],
      )
    }
  })

  test('siteSchemaChanged announces a new revision to a token reading published content and refuses sessions without a content read', async () => {
    const query = `subscription { siteSchemaChanged { revision } }`
    await using owner = await openOwnerClient()
    await using subscriber = await openWsSubscriber(
      serverHandle.port,
      await serviceBearerHeaders(),
    )
    const stream = subscriber.subscribe<{
      siteSchemaChanged: { revision: string } | null
    }>(query)
    const msg = await triggerUntilMessage(stream.next(), () =>
      owner.client.query('select app_private.record_site_schema($1)', [
        `subs-${crypto.randomUUID()}`,
      ]),
    )
    expect(msg.payload?.data?.siteSchemaChanged?.revision).toMatch(/^subs-/u)

    await expectSubscriptionRejected({}, query)
    await expectSubscriptionRejected(
      await serviceBearerHeaders(scopesForPermissions(['asset_read'])),
      query,
    )
  })

  test('assetChanged and assetTreeChanged reject anonymous subscribers', async () => {
    await expectSubscriptionRejected(
      {},
      `subscription { assetChanged { event id } }`,
    )
    await expectSubscriptionRejected(
      {},
      `subscription { assetTreeChanged { event id } }`,
    )
  })
})
