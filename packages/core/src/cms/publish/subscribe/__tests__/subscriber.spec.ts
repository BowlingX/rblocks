import type { ExecutionResult } from 'graphql'
import type { Client, ClientOptions, Sink } from 'graphql-ws'

import { GraphQLError } from 'graphql'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { OAuthTokenClient } from '../token-client.js'

import { createSubscriber } from '../subscriber.js'

const log = vi.hoisted(() => ({
  debug: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
}))
vi.mock('#logger', () => ({ logger: { child: () => log } }))

interface StubFactoryHandle {
  factory: (options: ClientOptions) => Client
  capturedOptions(): ClientOptions
}

function stubWsFactory(): StubFactoryHandle {
  let captured: ClientOptions | null = null
  const stubClient: Client = {
    subscribe() {
      return () => {}
    },
    async dispose() {},
    terminate() {},
    iterate() {
      throw new Error('not implemented')
    },
    on() {
      return () => {}
    },
    opened: true,
  } as unknown as Client
  return {
    factory(options) {
      captured = options
      return stubClient
    },
    capturedOptions() {
      if (!captured) throw new Error('factory not called')
      return captured
    },
  }
}

function rejectingTokenClient(err: unknown): OAuthTokenClient {
  return {
    async getAccessToken() {
      throw err
    },
    peekToken: () => null,
    invalidate: () => {},
  }
}

function resolvingTokenClient(token = 'tok-abc'): OAuthTokenClient {
  return {
    async getAccessToken() {
      return token
    },
    peekToken: () => token,
    invalidate: () => {},
  }
}

function spyingTokenClient(token = 'tok-abc') {
  const invalidate = vi.fn()
  const client: OAuthTokenClient = {
    async getAccessToken() {
      return token
    },
    peekToken: () => token,
    invalidate,
  }
  return { client, invalidate }
}

type CloseHandler = (event: unknown) => void
type ConnectedHandler = (...args: unknown[]) => void

const WS_ENDPOINT = 'ws://localhost:9005/api/graphql'

describe('createSubscriber url callback', () => {
  let infoSpy: ReturnType<typeof vi.spyOn>
  let errorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    infoSpy = vi.spyOn(log, 'debug').mockImplementation(() => {})
    errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    infoSpy.mockRestore()
    errorSpy.mockRestore()
  })

  test('happy path: returns the ws endpoint and logs a connect attempt', async () => {
    const stub = stubWsFactory()
    createSubscriber({
      wsEndpoint: WS_ENDPOINT,
      tokenClient: resolvingTokenClient(),
      createWsClient: stub.factory,
    })

    const url = stub.capturedOptions().url
    if (typeof url !== 'function') throw new TypeError('expected async url')
    const resolved = await url()
    expect(resolved).toBe(WS_ENDPOINT)

    const infoCall = infoSpy.mock.calls.find(
      (args: unknown[]) => args[1] === 'Connecting subscription',
    )
    expect(infoCall).toBeDefined()
  })

  test('socket errors log the underlying error without the socket or headers', () => {
    const stub = stubWsFactory()
    createSubscriber({
      wsEndpoint: WS_ENDPOINT,
      tokenClient: resolvingTokenClient(),
      createWsClient: stub.factory,
    })
    const err = new Error('connection failed')
    stub.capturedOptions().on?.error?.({
      error: err,
      target: { headers: { authorization: 'never-log-this' } },
    })
    expect(errorSpy).toHaveBeenCalledWith(
      { err, attempt: 0 },
      'Subscription error',
    )
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('never-log-this')
  })

  test('token fetch failure: url still resolves, logs the error, never rejects', async () => {
    const fetchErr = new TypeError('fetch failed', {
      cause: Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }),
    })
    const stub = stubWsFactory()
    createSubscriber({
      wsEndpoint: WS_ENDPOINT,
      tokenClient: rejectingTokenClient(fetchErr),
      createWsClient: stub.factory,
    })

    const url = stub.capturedOptions().url
    if (typeof url !== 'function') throw new TypeError('expected async url')

    // Must resolve, never reject — rejection is what surfaces as Node's unhandled-rejection log.
    await expect(url()).resolves.toBe(WS_ENDPOINT)

    const failureLog = errorSpy.mock.calls.find(
      (args: unknown[]) => args[1] === 'Subscription connection failed',
    )
    expect(failureLog).toBeDefined()
    expect(failureLog?.[0]).toMatchObject({ err: fetchErr, attempt: 1 })
  })

  test('attempt counter increments on each url() call', async () => {
    const stub = stubWsFactory()
    createSubscriber({
      wsEndpoint: WS_ENDPOINT,
      tokenClient: rejectingTokenClient(new Error('down')),
      createWsClient: stub.factory,
    })

    const url = stub.capturedOptions().url
    if (typeof url !== 'function') throw new TypeError('expected async url')
    await url()
    await url()
    await url()

    const attemptLogs = infoSpy.mock.calls.filter(
      (args: unknown[]) => args[1] === 'Connecting subscription',
    )
    expect(attemptLogs.map((call: unknown[]) => call[0])).toEqual([
      { attempt: 1 },
      { attempt: 2 },
      { attempt: 3 },
    ])
  })
})

describe('createSubscriber close handling', () => {
  let infoSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    infoSpy = vi.spyOn(log, 'debug').mockImplementation(() => {})
  })

  afterEach(() => {
    infoSpy.mockRestore()
  })

  function handlersFor(
    invalidateToken: OAuthTokenClient,
    onReconnect?: (disconnectedAt: Date) => void,
  ) {
    const stub = stubWsFactory()
    createSubscriber({
      wsEndpoint: WS_ENDPOINT,
      tokenClient: invalidateToken,
      createWsClient: stub.factory,
      onReconnect,
    })
    const options = stub.capturedOptions()
    const url = options.url
    if (typeof url !== 'function') throw new TypeError('expected async url')
    const on = options.on as {
      closed: CloseHandler
      connected: ConnectedHandler
    }
    return {
      url,
      closed: on.closed,
      connected: on.connected,
      message: () => options.on?.message?.({ type: 'pong' } as never),
    }
  }

  test('1006 before the handshake completes invalidates the token (upgrade rejection)', async () => {
    const { client, invalidate } = spyingTokenClient()
    const { url, closed } = handlersFor(client)

    await url()
    closed({ code: 1006 })

    expect(invalidate).toHaveBeenCalledOnce()
  })

  test('1006 after a successful connect does NOT invalidate (healthy session dropped)', async () => {
    const { client, invalidate } = spyingTokenClient()
    const { url, closed, connected } = handlersFor(client)

    await url()
    connected()
    closed({ code: 1006 })

    expect(invalidate).not.toHaveBeenCalled()
  })

  test('reports when it last heard from the server once it connects again', async () => {
    const onReconnect = vi.fn()
    const { url, closed, connected, message } = handlersFor(
      spyingTokenClient().client,
      onReconnect,
    )

    await url()
    connected()
    expect(onReconnect).not.toHaveBeenCalled()
    vi.setSystemTime(new Date('2026-10-16T10:00:00Z'))
    message()
    vi.setSystemTime(new Date('2026-10-16T10:15:00Z'))
    closed({ code: 1006 })
    vi.setSystemTime(new Date('2026-10-16T10:15:05Z'))
    closed({ code: 1006 })
    connected()

    expect(onReconnect).toHaveBeenCalledExactlyOnceWith(
      new Date('2026-10-16T10:00:00Z'),
    )
    vi.useRealTimers()
  })

  test('reports the time it started when the first attempt to connect fails', async () => {
    vi.setSystemTime(new Date('2026-10-16T10:00:00Z'))
    const onReconnect = vi.fn()
    const { url, closed, connected } = handlersFor(
      spyingTokenClient().client,
      onReconnect,
    )

    await url()
    vi.setSystemTime(new Date('2026-10-16T10:05:00Z'))
    closed({ code: 1006 })
    connected()

    expect(onReconnect).toHaveBeenCalledExactlyOnceWith(
      new Date('2026-10-16T10:00:00Z'),
    )
    vi.useRealTimers()
  })

  test('a normal close (1000) does NOT invalidate', async () => {
    const { client, invalidate } = spyingTokenClient()
    const { url, closed } = handlersFor(client)

    await url()
    closed({ code: 1000 })

    expect(invalidate).not.toHaveBeenCalled()
  })

  test('an explicit 4401 invalidates even after a successful connect', async () => {
    const { client, invalidate } = spyingTokenClient()
    const { url, closed, connected } = handlersFor(client)

    await url()
    connected()
    closed({ code: 4401 })

    expect(invalidate).toHaveBeenCalledOnce()
  })
})

describe('createSubscriber keep-alive', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  test('drops a connection whose server leaves a ping unanswered, and no other', async () => {
    const terminate = vi.fn()
    let on: ClientOptions['on']
    createSubscriber({
      wsEndpoint: WS_ENDPOINT,
      tokenClient: resolvingTokenClient(),
      createWsClient: (options) => {
        on = options.on
        return { terminate } as unknown as Client
      },
    })

    on?.ping?.(false, {})
    await vi.advanceTimersByTimeAsync(1000)
    on?.message?.({ type: 'pong' } as never)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(terminate).not.toHaveBeenCalled()

    on?.ping?.(false, {})
    await vi.advanceTimersByTimeAsync(5000)
    expect(terminate).toHaveBeenCalledOnce()
  })
})

describe('createSubscriber operation errors', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(log, 'debug').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const MINUTE_MS = 60_000
  const failed = {
    data: { publishChanged: null },
    errors: [new GraphQLError('Execution timeout exceeded')],
  }
  const refused = [
    new GraphQLError('nope', { extensions: { code: 'UNAUTHENTICATED' } }),
  ]

  function subscribed() {
    const streams: { sink: Sink<ExecutionResult>; stop: () => void }[] = []
    const terminate = vi.fn()
    const subscribe = vi.fn((_payload, sink: Sink<ExecutionResult>) => {
      const stop = vi.fn(() => sink.complete())
      streams.push({ sink, stop })
      return stop
    })
    const { client, invalidate } = spyingTokenClient()
    const onReconnect = vi.fn()
    const sink = { next: vi.fn(), error: vi.fn(), complete: vi.fn() }
    const subscriber = createSubscriber({
      wsEndpoint: WS_ENDPOINT,
      tokenClient: client,
      createWsClient: () => ({ subscribe, terminate }) as unknown as Client,
      onReconnect,
    })
    const open = () =>
      subscriber.subscribe(
        { kind: 'Document', definitions: [] } as never,
        {},
        sink,
      )
    return {
      streams,
      subscribe,
      terminate,
      invalidate,
      onReconnect,
      sink,
      open,
      unsubscribe: open(),
    }
  }

  test('renews the token once and subscribes again after an operation error', async () => {
    const {
      streams,
      subscribe,
      terminate,
      invalidate,
      onReconnect,
      sink,
      open,
      unsubscribe,
    } = subscribed()
    open()
    const failedAt = Date.now()
    streams[0]!.sink.error(refused)
    streams[1]!.sink.error(refused)

    expect(sink.error).toHaveBeenCalledWith(refused)
    expect(invalidate).toHaveBeenCalledOnce()
    expect(terminate).toHaveBeenCalledOnce()

    expect(onReconnect).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2000)
    expect(subscribe).toHaveBeenCalledTimes(4)
    expect(onReconnect).toHaveBeenCalledWith(new Date(failedAt - MINUTE_MS))

    unsubscribe()
    streams[2]!.sink.error(new Error('lost'))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(subscribe).toHaveBeenCalledTimes(4)
  })

  test('replaces the stream of an event with errors, which stays open until then', async () => {
    const { streams, subscribe, onReconnect, sink } = subscribed()
    const failedAt = Date.now()
    const later = { data: { publishChanged: { event: 'update' } } }
    streams[0]!.sink.next(failed)
    await vi.advanceTimersByTimeAsync(500)
    streams[0]!.sink.next(later)
    streams[0]!.sink.next(failed)

    expect(streams[0]!.stop).not.toHaveBeenCalled()
    expect(sink.next.mock.calls).toEqual([
      [failed.data],
      [later.data],
      [failed.data],
    ])
    expect(sink.error).toHaveBeenCalledExactlyOnceWith(failed.errors)
    expect(onReconnect).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(500)
    expect(subscribe).toHaveBeenCalledTimes(2)
    expect(streams[0]!.stop).toHaveBeenCalledOnce()
    expect(subscribe.mock.invocationCallOrder[1]).toBeLessThan(
      vi.mocked(streams[0]!.stop).mock.invocationCallOrder[0]!,
    )
    expect(onReconnect).toHaveBeenCalledExactlyOnceWith(
      new Date(failedAt - MINUTE_MS),
    )
    await vi.advanceTimersByTimeAsync(60_000)
    expect(subscribe).toHaveBeenCalledTimes(2)
    expect(sink.complete).not.toHaveBeenCalled()
  })

  test('waits longer with each stream that fails, until an event arrives', async () => {
    const { streams, subscribe, sink, unsubscribe } = subscribed()
    streams[0]!.sink.next(failed)
    await vi.advanceTimersByTimeAsync(1000)
    streams[1]!.sink.next(failed)
    await vi.advanceTimersByTimeAsync(1000)
    expect(subscribe).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1000)
    expect(subscribe).toHaveBeenCalledTimes(3)

    streams[2]!.sink.next({ data: { publishChanged: null } })
    streams[2]!.sink.next(failed)
    await vi.advanceTimersByTimeAsync(1000)
    expect(subscribe).toHaveBeenCalledTimes(4)

    unsubscribe()
    expect(streams[3]!.stop).toHaveBeenCalledOnce()
    expect(sink.complete).toHaveBeenCalledOnce()
  })

  test.each([
    ['the last event that arrived', 5 * MINUTE_MS, 5 * MINUTE_MS],
    ['an hour at most', 120 * MINUTE_MS, 60 * MINUTE_MS],
  ])('replays from %s', async (_case, quiet, expected) => {
    const { streams, onReconnect } = subscribed()
    await vi.advanceTimersByTimeAsync(MINUTE_MS)
    streams[0]!.sink.next({ data: { publishChanged: null } })
    await vi.advanceTimersByTimeAsync(quiet)
    const failedAt = Date.now()
    streams[0]!.sink.next(failed)
    await vi.advanceTimersByTimeAsync(1000)
    expect(onReconnect).toHaveBeenCalledExactlyOnceWith(
      new Date(failedAt - expected),
    )
  })

  test('a refused subscription tries again without a replay or touching the shared connection', async () => {
    const { streams, subscribe, terminate, invalidate, onReconnect, sink } =
      subscribed()
    streams[0]!.sink.next({ errors: refused })
    streams[0]!.sink.complete()

    await vi.advanceTimersByTimeAsync(1000)
    expect(subscribe).toHaveBeenCalledTimes(2)
    expect(sink.error).toHaveBeenCalledExactlyOnceWith(refused)
    expect(sink.complete).not.toHaveBeenCalled()
    expect(onReconnect).not.toHaveBeenCalled()
    expect(invalidate).not.toHaveBeenCalled()
    expect(terminate).not.toHaveBeenCalled()
  })
})
