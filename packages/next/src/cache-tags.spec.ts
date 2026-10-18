import { context, trace } from '@opentelemetry/api'
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base'
import { withSpan } from '@rblocks/core/observability'
import { registerOTel } from '@vercel/otel'
import { cacheTag as nextCacheTag } from 'next/cache'
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest'

import { cacheTag } from '#cache-tags.js'
import { cacheBatch, taggedRead } from '#content/read.js'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))

const exporter = new InMemorySpanExporter()
const processor = new SimpleSpanProcessor(exporter)

beforeAll(() => {
  vi.stubEnv('OTEL_SDK_DISABLED', '')
  registerOTel({
    serviceName: 'cache-tags-test',
    instrumentations: [],
    spanProcessors: [processor],
    autoDetectResources: false,
  })
})
afterEach(() => exporter.reset())
afterAll(async () => {
  await processor.shutdown()
  context.disable()
  trace.disable()
  vi.unstubAllEnvs()
})

test('accumulates tags without duplicates and isolates concurrent fills', async () => {
  await Promise.all(
    ['about', 'contact'].map((slug) =>
      withSpan(slug, {}, async () => {
        cacheTag(`page:${slug}`, 'symbol:navigation')
        await Promise.resolve()
        cacheTag(`variant:${slug}`, 'symbol:navigation')
      }),
    ),
  )
  const spans = exporter.getFinishedSpans()
  expect(spans).toHaveLength(2)
  for (const span of spans) {
    expect(span.attributes['rblocks.cache.tags']).toEqual([
      `page:${span.name}`,
      'symbol:navigation',
      `variant:${span.name}`,
    ])
  }
  expect(nextCacheTag).toHaveBeenCalledWith('page:about', 'symbol:navigation')
})

test('records the tags selected by result-dependent reads and batches', async () => {
  const value = { items: [], nextCursor: null }
  expect(
    await taggedRead(
      'posts',
      'find',
      () => Promise.resolve(value),
      () => ['collection:posts'],
    ),
  ).toBe(value)
  await cacheBatch<number>('documents', ['documents'], () =>
    Promise.resolve([{ status: 'fulfilled', value: 1 }]),
  )
  expect(
    exporter.getFinishedSpans().map((span) => ({
      scope: span.attributes['rblocks.cache.name'],
      tags: span.attributes['rblocks.cache.tags'],
    })),
  ).toEqual([
    { scope: 'posts', tags: ['collection:posts'] },
    { scope: 'documents', tags: ['documents'] },
  ])
})

test('registers tags without an active span and preserves Next.js failures', () => {
  cacheTag('page:about')
  expect(nextCacheTag).toHaveBeenCalledWith('page:about')
  vi.mocked(nextCacheTag).mockImplementationOnce(() => {
    throw new Error('outside a cache scope')
  })
  expect(() => cacheTag('page:about')).toThrow('outside a cache scope')
})
