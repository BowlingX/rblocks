import type { Client, ClientOptions } from 'graphql-ws'

import { describe, expect, test, vi } from 'vitest'

import { logger } from '#logger'

import { onPublish, type PublishEvent } from '../on-publish.js'
import { hydratePublishPayload } from './mock-payloads.js'

interface StubClientState {
  options: ClientOptions
  /** Emits a fake `publishChanged` subscription payload to the current sink. */
  emit: (data: Record<string, unknown>) => void
  disposed: boolean
}

function stubWsClient(): {
  factory: (options: ClientOptions) => Client
  state: () => StubClientState
} {
  let state: StubClientState | null = null

  return {
    factory(options) {
      let activeSink: {
        next: (v: unknown) => void
        error: (e: unknown) => void
        complete: () => void
      } | null = null

      const client: Client = {
        subscribe(_payload: unknown, sink: unknown) {
          activeSink = sink as typeof activeSink
          return () => {
            activeSink = null
          }
        },
        async dispose() {
          if (state) state.disposed = true
        },
        terminate() {},
        iterate() {
          throw new Error('not implemented')
        },
        on() {
          return () => {}
        },
        opened: true,
      } as unknown as Client

      state = {
        options,
        emit(data) {
          activeSink?.next({ data })
        },
        disposed: false,
      }

      return client
    },
    state() {
      if (!state) throw new Error('factory not called')
      return state
    },
  }
}

function tokenResponse(token: string) {
  return new Response(
    JSON.stringify({
      access_token: token,
      token_type: 'Bearer',
      expires_in: 300,
    }),
    { status: 200 },
  )
}

interface HarnessOptions {
  /** Optional handler invoked for non-token requests (e.g. hydration). */
  onHydrate?: (url: string, init?: RequestInit) => Response | Promise<Response>
  callback?: (event: PublishEvent) => Promise<void>
}

function createHarness(options: HarnessOptions = {}) {
  const ws = stubWsClient()
  const seen: PublishEvent[] = []
  const fetchFn = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const str = String(url)
    if (str.includes('/oauth2/token')) return tokenResponse('tok')
    if (options.onHydrate) return options.onHydrate(str, init)
    throw new Error(`unexpected url ${str}`)
  })
  const handle = onPublish(
    options.callback ??
      ((event) => {
        seen.push(event)
      }),
    {
      graphqlUrl: 'http://api.example/api/graphql',
      authUrl: 'http://api.example/api/auth',
      clientId: 'c',
      clientSecret: 's',
      fetchFn: fetchFn as unknown as typeof fetch,
      createWsClient: ws.factory,
    },
  )
  return { ws, handle, seen, fetchFn }
}

describe('onPublish', () => {
  test('warms the token cache via the WS url callback so the upgrade can attach Authorization', async () => {
    const { ws, handle, fetchFn } = createHarness()
    try {
      // graphql-ws calls `url` before instantiating the wrapped WebSocket;
      // our `url` awaits `tokenClient.getAccessToken()` so the synchronous
      // `peekToken()` inside the WebSocket constructor sees a fresh token.
      const url = ws.state().options.url
      const resolved =
        typeof url === 'function' ? await (url as () => Promise<string>)() : url
      expect(resolved).toBe('ws://api.example/api/graphql')
      // The url callback must trigger a token fetch.
      expect(fetchFn).toHaveBeenCalledTimes(1)
      const firstCall = fetchFn.mock.calls[0]!
      expect(String(firstCall[0])).toContain('/oauth2/token')
    } finally {
      await handle[Symbol.asyncDispose]()
    }
  })

  test.each(['applied', 'failed'] as const)(
    'hydrates a %s publish and calls the callback with affected slugs/variants',
    async (status) => {
      const variantId = '00000000-0000-7000-8000-00000000aaaa'
      const payload = hydratePublishPayload('pub-99', {
        slugPaths: ['home'],
        subtreeSlugPaths: null,
        variantIds: [variantId],
        symbolIds: null,
        symbolSlugPaths: null,
        collectionNames: null,
        collectionItemIds: null,
        bulkCollectionNames: null,
        documentsChanged: true,
      })
      const { handle, seen, ws, fetchFn } = createHarness({
        onHydrate: (_url, init) => {
          expect(init?.method).toBe('POST')
          expect(new Headers(init?.headers).get('authorization')).toBe(
            'Bearer tok',
          )
          return new Response(JSON.stringify(payload))
        },
      })
      try {
        await new Promise<void>((r) => {
          setTimeout(r, 0)
        })

        ws.state().emit({
          publishChanged: {
            event: 'update',
            publish: { rowId: 'pub-99', status },
          },
        })

        await new Promise<void>((r) => {
          setTimeout(r, 10)
        })

        expect(seen).toHaveLength(1)
        expect(seen[0]).toMatchObject({
          publishId: 'pub-99',
          status,
          event: 'update',
          affectedVariantIds: [variantId],
          affectedSymbolIds: [],
        })
        expect(seen[0]!.affectedSlugs).toEqual(['home'])
        // Token fetch + hydration fetch.
        expect(fetchFn).toHaveBeenCalledTimes(2)
      } finally {
        await handle[Symbol.asyncDispose]()
      }
    },
  )

  test('logs a rejected callback instead of leaving an unhandled rejection', async () => {
    const error = vi.spyOn(logger, 'error').mockImplementation(() => {})
    const { handle, ws } = createHarness({
      callback: () => Promise.reject(new Error('boom')),
    })
    try {
      ws.state().emit({
        publishChanged: {
          event: 'update',
          publish: { rowId: 'pub-1', status: 'applying' },
        },
      })
      await new Promise<void>((r) => {
        setTimeout(r, 0)
      })

      expect(error).toHaveBeenCalledWith(
        { err: expect.any(Error), publishId: 'pub-1' },
        'Publish callback failed',
      )
    } finally {
      error.mockRestore()
      await handle[Symbol.asyncDispose]()
    }
  })

  test('unfinished statuses fire the callback with empty slugs/variants (no hydration)', async () => {
    const { handle, seen, ws, fetchFn } = createHarness()
    try {
      ws.state().emit({
        publishChanged: {
          event: 'update',
          publish: { rowId: 'pub-1', status: 'applying' },
        },
      })

      await new Promise<void>((r) => {
        setTimeout(r, 0)
      })

      expect(seen).toHaveLength(1)
      expect(seen[0]).toMatchObject({
        publishId: 'pub-1',
        status: 'applying',
        affectedSlugs: [],
        affectedVariantIds: [],
        affectedSymbolIds: [],
      })
      // No hydration fetch — and the token fetch never fired because the WS
      // connection wasn't established (no subscribe-time getAccessToken).
      expect(fetchFn).not.toHaveBeenCalled()
    } finally {
      await handle[Symbol.asyncDispose]()
      expect(ws.state().disposed).toBe(true)
    }
  })
})
