import type { AddJobFunction } from 'graphile-worker'

import { context, propagation, SpanStatusCode, trace } from '@opentelemetry/api'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import { W3CTraceContextPropagator } from '@opentelemetry/core'
import {
  BasicTracerProvider,
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base'
import { logger } from '@rblocks/core/logger'
import { withSpan } from '@rblocks/core/observability'
import { type DocumentNode, GraphQLError, parse } from 'graphql'
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest'

import {
  maskInternalError,
  ObservabilityPlugin,
} from '#observability/graphql.js'
import { requestLogging } from '#observability/request.js'
import { traceAddJob, traceTask, workerLogger } from '#observability/worker.js'

import { runGraphQLQuery, setup, getTestApp } from './helpers/utils.js'
import { buildPoolHelpers } from './helpers/worker-helpers.js'

const exporter = new InMemorySpanExporter()
const provider = new BasicTracerProvider({
  spanProcessors: [new SimpleSpanProcessor(exporter)],
})

beforeAll(() => {
  context.setGlobalContextManager(
    new AsyncLocalStorageContextManager().enable(),
  )
  trace.setGlobalTracerProvider(provider)
  propagation.setGlobalPropagator(new W3CTraceContextPropagator())
})
setup()
beforeAll(() => {
  getTestApp().get('/observability-denied', () => {
    throw new HTTPException(403, { message: 'Forbidden' })
  })
  getTestApp().get('/observability-crash', () => {
    throw new Error('crashed')
  })
})
afterEach(() => {
  exporter.reset()
  vi.restoreAllMocks()
})
afterAll(async () => {
  await provider.shutdown()
  context.disable()
  trace.disable()
  propagation.disable()
})

test('request logs include stable route and status without query strings or credentials', async () => {
  const info = vi.spyOn(logger, 'info').mockImplementation(() => {})
  const error = vi.spyOn(logger, 'error').mockImplementation(() => {})
  const app = new Hono()
  app.use('*', requestLogging)
  app.get('/items/:id', (c) => c.json({ ok: true }))
  app.get('/fail', () => {
    throw new Error('failed request')
  })
  app.get('/healthz', (c) => c.text('ok'))
  app.onError((_error, c) => c.text('Internal Server Error', 500))
  const response = await withSpan('http', {}, () =>
    app.request('/items/123?token=secret', {
      headers: { authorization: 'secret' },
    }),
  )
  expect(response.headers.get('x-request-id')).toBeTruthy()
  const requestSpan = exporter
    .getFinishedSpans()
    .find((span) => span.name === 'http')!
  expect(response.headers.get('x-trace-id')).toBe(
    requestSpan.spanContext().traceId,
  )
  expect(response.headers.get('x-span-id')).toBe(
    requestSpan.spanContext().spanId,
  )
  expect(info).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      route: '/items/:id',
      status: 200,
      method: 'GET',
    }),
    'Request completed',
  )
  expect(JSON.stringify(info.mock.calls)).not.toContain('secret')
  await withSpan('http', {}, () => app.request('/fail'))
  expect(error).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ status: 500, err: expect.any(Error) }),
    'Request completed',
  )
  expect(exporter.getFinishedSpans().at(-1)?.status.code).toBe(
    SpanStatusCode.ERROR,
  )
  await app.request('/healthz')
  expect(info).toHaveBeenCalledOnce()
  const untraced = await app.request('/items/no-trace')
  expect(untraced.headers.has('x-trace-id')).toBe(false)
  expect(untraced.headers.has('x-span-id')).toBe(false)
})

test('Grafast operations retain their request parent and report GraphQL errors', async () => {
  await withSpan('request', {}, async () => {
    const success = await runGraphQLQuery({
      query: 'query Observability { currentUserId }',
    })
    expect(success.errors).toBeUndefined()
    const failure = await runGraphQLQuery({
      query: 'query Forbidden { documents { nodes { id } } }',
    })
    expect(failure.errors?.length).toBeGreaterThan(0)
  })
  const spans = exporter.getFinishedSpans()
  const operations = spans.filter((span) => span.name === 'graphql.execute')
  expect(operations).toHaveLength(2)
  expect(operations[0]?.attributes['graphql.operation.name']).toBe(
    'Observability',
  )
  expect(operations[1]?.status.code).toBe(SpanStatusCode.ERROR)
  const request = spans.find((span) => span.name === 'request')!
  expect(
    operations.every(
      (span) => span.parentSpanContext?.spanId === request.spanContext().spanId,
    ),
  ).toBe(true)
})

test('subscription payloads are short root spans linked to the subscription', async () => {
  async function* payloads() {
    yield { data: { tick: 1 } }
    yield { errors: [new GraphQLError('lost')] }
  }
  const subscribe = ObservabilityPlugin.grafast?.middleware?.subscribe as (
    next: () => AsyncGenerator<unknown>,
    event: { args: { document: DocumentNode } },
  ) => Promise<AsyncGenerator<unknown>>
  const stream = await withSpan('request', {}, () =>
    subscribe(payloads, {
      args: { document: parse('subscription Ticks { tick }') },
    }),
  )
  expect(await Array.fromAsync(stream)).toHaveLength(2)
  const spans = exporter.getFinishedSpans()
  const execute = spans.find((span) => span.name === 'graphql.execute')!
  const deliveries = spans.filter(
    (span) => span.name === 'graphql.subscription.next',
  )
  expect(deliveries).toHaveLength(2)
  expect(
    deliveries.every(
      (span) =>
        !span.parentSpanContext &&
        span.links[0]?.context.spanId === execute.spanContext().spanId,
    ),
  ).toBe(true)
  expect(deliveries[1]?.status.code).toBe(SpanStatusCode.ERROR)
})

test('job attempts have independent traces linked to enqueue and preserve retry failures', async () => {
  vi.spyOn(logger, 'info').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  const helpers = buildPoolHelpers(getDbPool(), { attempts: 2 })
  const addJob = vi.fn<AddJobFunction>(async () => helpers.job)
  await withSpan('request', {}, () =>
    traceAddJob(addJob)('processAsset', { assetId: 'asset-1' }),
  )
  const payload = addJob.mock.calls[0]![1]
  const task = traceTask<'processAsset'>(async (input, job) => {
    expect(input).toEqual({ assetId: 'asset-1' })
    await job.query('select 1')
    throw new Error('retry me')
  })
  await expect(task(payload as ProcessAssetPayload, helpers)).rejects.toThrow(
    'retry me',
  )
  await expect(task({ assetId: 'asset-1' }, helpers)).rejects.toThrow(
    'retry me',
  )
  const spans = exporter.getFinishedSpans()
  const producer = spans.find((span) => span.name === 'rblocks.job.enqueue')!
  const attempts = spans.filter((span) => span.name === 'rblocks.job.execute')
  expect(attempts).toHaveLength(2)
  expect(attempts[0]?.links[0]?.context).toMatchObject({
    traceId: producer.spanContext().traceId,
    spanId: producer.spanContext().spanId,
  })
  expect(attempts[1]?.links).toEqual([])
  expect(new Set(attempts.map((span) => span.spanContext().traceId)).size).toBe(
    2,
  )
  expect(
    attempts.every(
      (span) =>
        !span.parentSpanContext && span.status.code === SpanStatusCode.ERROR,
    ),
  ).toBe(true)
  expect(attempts[0]?.attributes['rblocks.job.attempt']).toBe(2)
})

test('worker framework logs exclude job payloads', () => {
  const info = vi.spyOn(logger, 'info').mockImplementation(() => {})
  workerLogger.info('completed', {
    job: {
      id: 'job-1',
      task_identifier: 'sendEmail',
      attempts: 2,
      payload: { resetLink: 'never-log-this' },
    },
    duration: 12,
  })
  expect(info).toHaveBeenCalledWith(
    expect.objectContaining({
      job_id: 'job-1',
      task: 'sendEmail',
      attempt: 2,
      duration_ms: 12,
    }),
    'completed',
  )
  expect(JSON.stringify(info.mock.calls)).not.toContain('never-log-this')
})

test('unhandled route errors are logged when no request logging reports them', async () => {
  const error = vi.spyOn(logger, 'error').mockImplementation(() => {})
  const response = await getTestApp().request('/observability-crash')
  expect(response.status).toBe(500)
  expect(error).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ err: expect.any(Error) }),
    'Request failed',
  )
})

test('application error handling preserves intentional HTTP responses', async () => {
  const app = getTestApp()
  const response = await app.request('/observability-denied')
  expect(response.status).toBe(403)
  expect(await response.text()).toBe('Forbidden')
})

test('internal GraphQL failures log their reference without exposing details to clients', () => {
  const error = vi.spyOn(logger, 'error').mockImplementation(() => {})
  const originalError = new Error('private database details')
  const masked = maskInternalError(
    new GraphQLError('query failed', {
      originalError,
      path: ['items'],
      extensions: { secret: 'hidden' },
    }),
  )
  expect(masked.path).toEqual(['items'])
  expect(masked.extensions).toEqual({ errorId: expect.any(String) })
  expect(JSON.stringify(masked)).not.toMatch(/private database details|hidden/u)
  expect(error).toHaveBeenCalledWith(
    {
      err: originalError,
      errorId: masked.extensions['errorId'],
      component: 'graphql',
    },
    'GraphQL execution failed',
  )
  const validation = new GraphQLError('Invalid field')
  expect(maskInternalError(validation)).toBe(validation)
})
