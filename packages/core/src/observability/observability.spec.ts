import { context, trace, SpanStatusCode } from '@opentelemetry/api'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import { suppressTracing } from '@opentelemetry/core'
import {
  BasicTracerProvider,
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import * as z from 'zod'

import { createResolveAction } from '#cms/static/create-resolve-action.js'
import { createResolveBatcher } from '#cms/static/resolve-batch.js'
import { createLogger, withLogContext } from '#logger/index.js'
import {
  captureInput,
  configureInputCapture,
  withRootSpan,
  withSpan,
} from '#observability/index.js'
import { defineResolver } from '#schema/define-resolver.js'
import { defineResolverInput } from '#schema/resolvers.js'

const exporter = new InMemorySpanExporter()
const provider = new BasicTracerProvider({
  spanProcessors: [new SimpleSpanProcessor(exporter)],
})

beforeAll(() => {
  context.setGlobalContextManager(
    new AsyncLocalStorageContextManager().enable(),
  )
  trace.setGlobalTracerProvider(provider)
})
afterEach(() => {
  exporter.reset()
  configureInputCapture(false)
})
afterAll(async () => {
  await provider.shutdown()
  context.disable()
  trace.disable()
})

test('a root span records and links even where the caller suppressed tracing', async () => {
  const cause = await withSpan('cause', {}, (span) => span.spanContext())
  await context.with(suppressTracing(context.active()), () =>
    withSpan('suppressed', {}, () =>
      withRootSpan('background', {}, () => null, {
        links: [{ context: cause }],
      }),
    ),
  )
  const spans = exporter.getFinishedSpans()
  expect(spans.map((span) => span.name)).toEqual(['cause', 'background'])
  expect(spans[1]?.parentSpanContext).toBeUndefined()
  expect(spans[1]?.links.map((link) => link.context.spanId)).toEqual([
    cause.spanId,
  ])
})

test('logs follow active nested spans and isolate concurrent requests', async () => {
  const lines: string[] = []
  const log = createLogger({
    level: 'info',
    destination: {
      write: (line) => {
        lines.push(line)
      },
    },
  }).child({ component: 'test' })
  await Promise.all(
    ['a', 'b'].map((id) =>
      withSpan('request', {}, async () => {
        await withLogContext({ request_id: id }, async () => {
          log.debug('hidden')
          log.info('start')
          await withSpan('child', {}, async () => {
            await Promise.resolve()
            log.info({ password: 'hidden' }, 'child')
          })
          log.info('end')
        })
      }),
    ),
  )
  log.info('outside')
  const records = lines.map(
    (line) => JSON.parse(line) as Record<string, unknown>,
  )
  for (const id of ['a', 'b']) {
    const request = records.filter((record) => record['request_id'] === id)
    expect(request).toHaveLength(3)
    expect(new Set(request.map((record) => record['trace_id'])).size).toBe(1)
    expect(request[0]?.['span_id']).toBe(request[2]?.['span_id'])
    expect(request[1]?.['span_id']).not.toBe(request[0]?.['span_id'])
    expect(request[1]?.['password']).toBe('[Redacted]')
  }
  expect(records[0]?.['trace_id']).not.toBe(
    records.find((record) => record['request_id'] === 'b')?.['trace_id'],
  )
  expect(records.at(-1)).not.toHaveProperty('trace_id')
  expect(records.at(-1)).not.toHaveProperty('request_id')
})

test('input capture is opt-in, redacted, bounded, and cannot fail the operation', async () => {
  await withSpan('disabled', {}, (span) =>
    captureInput(span, 'input', { id: 1 }),
  )
  expect(exporter.getFinishedSpans()[0]?.attributes).toEqual({})
  configureInputCapture(true)
  await withSpan('enabled', {}, (span) => {
    captureInput(span, 'input', {
      id: 1,
      nested: { accessToken: 'secret', password: 'hidden' },
    })
    captureInput(
      span,
      'large',
      Array.from({ length: 20 }, () => 'x'.repeat(512)),
    )
    captureInput(
      span,
      'wide',
      Array.from({ length: 20 }, () => Array.from({ length: 20 }, () => 0)),
    )
    captureInput(span, 'broken', 1, () => {
      throw new Error('serializer failed')
    })
  })
  const attributes = exporter.getFinishedSpans()[1]!.attributes
  expect(JSON.parse(String(attributes['input']))).toEqual({
    id: 1,
    nested: { accessToken: '[Redacted]', password: '[Redacted]' },
  })
  expect(attributes['large.truncated']).toBe(true)
  expect(attributes['wide.truncated']).toBe(true)
  expect(attributes['broken']).toBe('[Unserializable]')
})

test('resolver spans capture validated inputs and report per-item failures', async () => {
  configureInputCapture(true)
  const input = defineResolverInput<number>()({
    name: 'test',
    input: z.object({ id: z.coerce.number(), privateData: z.string() }),
  })
  const resolver = defineResolver(input, {
    traceInput: ({ id }) => ({ id }),
    resolve: async ({ id }) => {
      if (id === 2) throw new Error('failed item')
      return id
    },
  })
  const result = await withSpan('request', {}, () =>
    createResolveAction([resolver])([
      {
        resolver: 'test',
        inputs: [
          { id: '1', privateData: 'never captured' },
          { id: 2, privateData: 'never captured' },
          { id: 'invalid' },
        ],
      },
    ]),
  )
  expect(result[0]?.data?.[0]).toBe(1)
  const spans = exporter.getFinishedSpans()
  const operation = spans.find((span) => span.name === 'rblocks.resolver')!
  expect(operation.attributes['rblocks.resolver.error_count']).toBe(2)
  expect(operation.status.code).toBe(SpanStatusCode.ERROR)
  expect(
    operation.events.some(
      (event) => event.name === 'resolver.validation_failed',
    ),
  ).toBe(true)
  const items = spans.filter((span) => span.name === 'rblocks.resolver.resolve')
  expect(items).toHaveLength(2)
  expect(items[0]?.attributes['rblocks.resolver.validated_input']).toBe(
    '{"id":1}',
  )
  expect(JSON.stringify(spans.map((span) => span.attributes))).not.toContain(
    'privateData',
  )
  expect(
    items.every(
      (span) =>
        span.parentSpanContext?.spanId === operation.spanContext().spanId,
    ),
  ).toBe(true)
})

test('batching stays deduplicated and records actual cache hits', async () => {
  const calls: unknown[] = []
  const enqueue = createResolveBatcher(async (requests) => {
    calls.push(requests)
    return requests.map((request) => ({ data: request.inputs }))
  })
  await withSpan('request', {}, async () => {
    const first = enqueue('echo', 1, '1')
    expect(enqueue('echo', 1, '1')).toBe(first)
    await expect(first).resolves.toBe(1)
  })
  expect(calls).toHaveLength(1)
  const request = exporter
    .getFinishedSpans()
    .find((span) => span.name === 'request')!
  expect(request.attributes).toMatchObject({
    'rblocks.resolver_cache.lookups': 2,
    'rblocks.resolver_cache.hits': 1,
  })
})
