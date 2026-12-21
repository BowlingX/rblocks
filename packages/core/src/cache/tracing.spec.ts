import { context, propagation, trace } from '@opentelemetry/api'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import { suppressTracing, W3CTraceContextPropagator } from '@opentelemetry/core'
import {
  BasicTracerProvider,
  InMemorySpanExporter,
  type ReadableSpan,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base'
import { Redis } from 'ioredis'
import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'

import { CloudflarePurger } from '#cdn/purge.js'
import { withSpan } from '#observability'

import { SharedTags } from './shared-tags.js'

const url = process.env['TEST_REDIS_URL'] ?? ''
const exporter = new InMemorySpanExporter()
const provider = new BasicTracerProvider({
  spanProcessors: [new SimpleSpanProcessor(exporter)],
})

beforeAll(() => {
  context.setGlobalContextManager(
    new AsyncLocalStorageContextManager().enable(),
  )
  propagation.setGlobalPropagator(new W3CTraceContextPropagator())
  trace.setGlobalTracerProvider(provider)
})
afterEach(() => {
  exporter.reset()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
afterAll(async () => {
  await provider.shutdown()
  context.disable()
  propagation.disable()
  trace.disable()
})

const spanNamed = (name: string) =>
  exporter.getFinishedSpans().find((span) => span.name === name)

function expectLinkedRoot(span: ReadableSpan | undefined, from: ReadableSpan) {
  expect(span?.spanContext().traceId).not.toBe(from.spanContext().traceId)
  expect(span?.links.map((link) => link.context.spanId)).toContain(
    from.spanContext().spanId,
  )
}

it('purges in a trace of its own that links to the request which revalidated the tag', async () => {
  vi.useFakeTimers()
  const ok = { success: true, errors: [], result: { id: 'purge' } }
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(ok)),
  )
  const zone = {
    zoneId: 'zone',
    apiToken: 'token',
    site: 'example.com',
    siteTag: 'site',
  }
  const purger = new CloudflarePurger(zone)
  await purger.connect()
  await withSpan('request', {}, () => {
    purger.purge(['page:/'])
  })
  await vi.advanceTimersByTimeAsync(250)
  const purge = spanNamed('rblocks.cdn.purge')
  expect(purge?.attributes).toMatchObject({
    'rblocks.cdn.requests': 1,
    'rblocks.cdn.tags': ['example.com/page%3A%2F'],
    'rblocks.cdn.whole_site': false,
  })
  expectLinkedRoot(purge, spanNamed('request')!)
})

it('purges in a trace of its own although the request that queued the purge suppressed tracing', async () => {
  const ok = { success: true, errors: [], result: { id: 'purge' } }
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(ok)),
  )
  const purger = new CloudflarePurger({
    zoneId: 'zone',
    apiToken: 'token',
    site: 'example.com',
    siteTag: 'site',
  })
  await purger.connect()
  context.with(suppressTracing(context.active()), () => {
    purger.purge(['page:/'])
  })
  await vi.waitFor(() => {
    expect(spanNamed('rblocks.cdn.purge')).toBeDefined()
  })
})

it.skipIf(!url)(
  'applies a revalidation on another instance in a trace of its own that links to the one that shared it, although it began following inside a request that suppressed tracing',
  async () => {
    const site = `${randomUUID()}.example.com`
    const clients = [new Redis(url), new Redis(url)]
    const [first, second] = clients.map(
      (client) => new SharedTags(Promise.resolve(client), site, 'site'),
    ) as [SharedTags, SharedTags]
    const expire = vi.fn(async () => {})
    await Promise.all([
      first.follow(vi.fn()),
      context.with(suppressTracing(context.active()), () =>
        second.follow(expire),
      ),
    ])
    await Promise.all([first.sync(), second.sync()])

    await withSpan('request', {}, () =>
      first.publish(['page:/'], { expire: 0 }),
    )
    await vi.waitFor(() => {
      expect(spanNamed('rblocks.cache.sync')).toBeDefined()
    })
    expect(spanNamed('rblocks.cache.sync')?.attributes).toMatchObject({
      'rblocks.cache.tags': ['page:/'],
      'rblocks.cache.forgotten': false,
    })
    expectLinkedRoot(
      spanNamed('rblocks.cache.sync'),
      spanNamed('rblocks.cache.share')!,
    )
    expect(spanNamed('rblocks.cache.share')?.parentSpanContext?.spanId).toBe(
      spanNamed('request')?.spanContext().spanId,
    )
    for (const client of clients) client.disconnect()
  },
)

it.skipIf(!url)(
  'links a sync only to the revalidations it applies from other instances, not to its own',
  async () => {
    const site = `${randomUUID()}.example.com`
    const clients = [new Redis(url), new Redis(url)]
    const [first, second] = clients.map(
      (client) => new SharedTags(Promise.resolve(client), site, 'site'),
    ) as [SharedTags, SharedTags]
    const { promise: blocked, resolve: release } = Promise.withResolvers<void>()
    const expire = vi
      .fn<(tags: string[]) => Promise<void>>()
      .mockReturnValueOnce(blocked)
      .mockResolvedValue()
    await Promise.all([first.follow(vi.fn()), second.follow(expire)])
    await Promise.all([first.sync(), second.sync()])

    await first.publish(['held'], { expire: 0 })
    await vi.waitFor(() => {
      expect(expire).toHaveBeenCalledOnce()
    })
    await withSpan('own', {}, () => second.publish(['own'], { expire: 0 }))
    await withSpan('other', {}, () => first.publish(['other'], { expire: 0 }))
    await sleep(200)
    release()

    const syncOf = (tag: string) =>
      exporter
        .getFinishedSpans()
        .find(
          (span) =>
            span.name === 'rblocks.cache.sync' &&
            span.attributes['rblocks.cache.tags']?.toString() === tag,
        )
    await vi.waitFor(() => {
      expect(syncOf('other')).toBeDefined()
    })
    const shareUnder = (parent: string) =>
      exporter
        .getFinishedSpans()
        .find(
          (span) =>
            span.name === 'rblocks.cache.share' &&
            span.parentSpanContext?.spanId ===
              spanNamed(parent)?.spanContext().spanId,
        )
    expect(syncOf('other')?.links.map((link) => link.context.spanId)).toEqual([
      shareUnder('other')?.spanContext().spanId,
    ])
    for (const client of clients) client.disconnect()
  },
)
