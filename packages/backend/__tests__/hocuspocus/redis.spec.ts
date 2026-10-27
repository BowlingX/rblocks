import type { onStoreDocumentPayload } from '@hocuspocus/server'

import { SkipFurtherHooksError } from '@hocuspocus/common'
import { Redis } from '@hocuspocus/extension-redis'
import { context, SpanStatusCode, trace } from '@opentelemetry/api'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import {
  BasicTracerProvider,
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base'
import { logger } from '@rblocks/core/logger'
import { randomUUID } from 'node:crypto'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
  vi,
} from 'vitest'

import { createRedisExtension } from '#hocuspocus/redis.js'
import { TracedHocuspocus } from '#hocuspocus/traced.js'

import { docValue } from '../helpers/collab.js'

const url = process.env['TEST_REDIS_URL']

const exporter = new InMemorySpanExporter()
const provider = new BasicTracerProvider({
  spanProcessors: [new SimpleSpanProcessor(exporter)],
})

describe.skipIf(!url)('collaboration over Redis', () => {
  const instances: TracedHocuspocus[] = []

  function instance() {
    const hocuspocus = new TracedHocuspocus({
      extensions: [createRedisExtension(url!)],
    })
    instances.push(hocuspocus)
    return hocuspocus
  }

  const redisOf = (hocuspocus: TracedHocuspocus) =>
    hocuspocus.configuration.extensions.find(
      (extension): extension is Redis => extension instanceof Redis,
    )!

  const documentName = () => `test-${randomUUID()}`

  beforeAll(() => {
    context.setGlobalContextManager(
      new AsyncLocalStorageContextManager().enable(),
    )
    trace.setGlobalTracerProvider(provider)
  })
  afterEach(() => {
    exporter.reset()
    vi.restoreAllMocks()
  })
  afterAll(async () => {
    for (const hocuspocus of instances) {
      await hocuspocus.hooks('onDestroy', { instance: hocuspocus })
    }
    await provider.shutdown()
    context.disable()
    trace.disable()
  })

  test('a change on one instance reaches the document open on another', async () => {
    const name = documentName()
    const first = await instance().openDirectConnection(name)
    const second = await instance().openDirectConnection(name)

    await first.transact((doc) => doc.getMap('state').set('title', 'first'))

    await expect(docValue(second.document!, 'state', 'title')).resolves.toBe(
      'first',
    )
    await Promise.all([first.disconnect(), second.disconnect()])
  })

  test('a document opened later starts from the state another instance holds', async () => {
    const name = documentName()
    const first = await instance().openDirectConnection(name)
    await first.transact((doc) => doc.getMap('state').set('title', 'unsaved'))

    const second = await instance().openDirectConnection(name)

    expect(second.document!.getMap('state').get('title')).toBe('unsaved')
    expect(exporter.getFinishedSpans().map((span) => span.name)).toContain(
      'rblocks.collaboration.afterLoadDocument',
    )
    await Promise.all([first.disconnect(), second.disconnect()])
  })

  test('a failed publish is logged instead of rejecting a hook nobody awaits', async () => {
    const hocuspocus = instance()
    const connection = await hocuspocus.openDirectConnection(documentName())
    const failure = vi.spyOn(logger, 'error').mockImplementation(() => {})
    vi.spyOn(redisOf(hocuspocus).pub, 'publish').mockRejectedValue(
      new Error('Redis is down') as never,
    )

    await connection.transact((doc) => doc.getMap('state').set('n', 1))
    await connection.transact((doc) => doc.getMap('state').set('n', 2))

    await vi.waitFor(() => {
      expect(failure).toHaveBeenCalledTimes(1)
    })
    expect(failure).toHaveBeenCalledWith(
      expect.objectContaining({ component: 'collaboration' }),
      expect.stringContaining('A collaboration hook failed'),
    )
    await connection.disconnect()
  })

  test('documents are stored without the lock while Redis is unreachable', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    const warning = vi.spyOn(logger, 'warn').mockImplementation(() => {})
    const extension = createRedisExtension('redis://127.0.0.1:1')
    const unreachable = new TracedHocuspocus({ extensions: [extension] })
    const payload = { documentName: documentName() } as onStoreDocumentPayload
    try {
      await vi.waitFor(() => {
        expect(extension.pub.status).toBe('reconnecting')
      })
      await unreachable.hooks('onStoreDocument', payload)
      await unreachable.hooks('onStoreDocument', payload)

      expect(warning).toHaveBeenCalledTimes(1)
      expect(warning).toHaveBeenCalledWith(
        expect.objectContaining({ component: 'collaboration' }),
        expect.stringContaining('without the store lock'),
      )
    } finally {
      extension.pub.disconnect()
      extension.sub.disconnect()
    }
  })

  test('an instance that finds the store lock taken skips the store quietly and without an error span', async () => {
    const payload = { documentName: documentName() } as onStoreDocumentPayload
    const [first, second] = [instance(), instance()]
    const printed = vi.spyOn(console, 'error')

    await first.hooks('onStoreDocument', payload)
    const skipped = await second
      .hooks('onStoreDocument', payload)
      .catch((error: unknown) => error)

    expect(skipped).toBeInstanceOf(SkipFurtherHooksError)
    expect(printed).not.toHaveBeenCalled()
    const stores = exporter
      .getFinishedSpans()
      .filter((span) => span.name === 'rblocks.collaboration.onStoreDocument')
    expect(stores).toHaveLength(2)
    expect(stores.map((span) => span.status.code)).not.toContain(
      SpanStatusCode.ERROR,
    )
    expect(
      stores.filter(
        (span) => span.attributes['rblocks.collaboration.skipped'] === true,
      ),
    ).toHaveLength(1)
  })
})
