import type { Client, ClientOptions } from 'graphql-ws'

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

  test('renews the token once and subscribes again after an operation error', async () => {
    const sinks: Array<{ error: (error: unknown) => void }> = []
    const terminate = vi.fn()
    const stubClient = {
      subscribe: vi.fn((_payload, sink) => {
        sinks.push(sink)
        return () => {}
      }),
      terminate,
      dispose: async () => {},
      on: () => () => {},
    } as unknown as Client
    const { client, invalidate } = spyingTokenClient()
    const onReconnect = vi.fn()
    const subscriber = createSubscriber({
      wsEndpoint: WS_ENDPOINT,
      tokenClient: client,
      createWsClient: () => stubClient,
      onReconnect,
    })
    const failedAt = new Date()
    const sink = { next: vi.fn(), error: vi.fn(), complete: vi.fn() }
    const unsubscribe = subscriber.subscribe(
      { kind: 'Document', definitions: [] } as never,
      {},
      sink,
    )
    const refused = [
      { message: 'nope', extensions: { code: 'UNAUTHENTICATED' } },
    ]
    sinks[0]!.error(refused)
    sinks[0]!.error(refused)

    expect(sink.error).toHaveBeenCalledWith(refused)
    expect(invalidate).toHaveBeenCalledOnce()
    expect(terminate).toHaveBeenCalledOnce()

    expect(onReconnect).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2000)
    expect(stubClient.subscribe).toHaveBeenCalledTimes(3)
    expect(onReconnect).toHaveBeenCalledWith(failedAt)

    unsubscribe()
    sinks[1]!.error(new Error('lost'))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(stubClient.subscribe).toHaveBeenCalledTimes(3)
  })
})
