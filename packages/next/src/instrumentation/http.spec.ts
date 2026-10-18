import type { Server } from 'node:http'

import { context, propagation, ROOT_CONTEXT, trace } from '@opentelemetry/api'
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base'
import { withSpan } from '@rblocks/core/observability'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'

import { parseEnv } from '#env.js'
import { httpInstrumentations } from '#instrumentation/http.js'
import { registerTelemetry } from '#instrumentation/telemetry.js'

const exporter = new InMemorySpanExporter()
const processor = new SimpleSpanProcessor(exporter)
const nativeFetch = globalThis.fetch
let server: Server
let origin: string
let instrumentations: ReturnType<typeof httpInstrumentations>

beforeAll(async () => {
  vi.stubEnv('OTEL_SDK_DISABLED', 'false')
  vi.stubEnv('OTEL_SERVICE_NAME', 'environment-service')
  const fetchConfig = {
    propagateContextUrls: new Array<string>(),
    dontPropagateContextUrls: new Array<string>(),
  }
  instrumentations = httpInstrumentations(fetchConfig)
  registerTelemetry(parseEnv({}), {
    serviceName: 'configured-service',
    instrumentations,
    spanProcessors: [processor],
    autoDetectResources: false,
    traceSampler: 'parentbased_always_on',
  })
  const { createServer } = createRequire(import.meta.url)(
    'node:http',
  ) as typeof import('node:http')
  server = createServer((request, response) => {
    response.setHeader('content-type', 'application/json')
    response.end(
      JSON.stringify({ traceparent: request.headers['traceparent'] ?? null }),
    )
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string')
    throw new Error('Missing server address')
  origin = `http://127.0.0.1:${address.port}`
  fetchConfig.propagateContextUrls.push(`${origin}/`)
  fetchConfig.dontPropagateContextUrls.push(`${origin}/private`)
})

afterAll(async () => {
  vi.unstubAllEnvs()
  globalThis.fetch = nativeFetch
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
  instrumentations.forEach((instrumentation) => instrumentation.disable())
  await processor.shutdown()
  context.disable()
  trace.disable()
  propagation.disable()
  Reflect.deleteProperty(globalThis, Symbol.for('@rblocks/next-telemetry'))
})

test('propagates concurrent requests after Next.js replaces global fetch, with response correlation headers', async () => {
  expect(process.env['OTEL_SDK_DISABLED']).toBe('false')
  expect(process.env['OTEL_SERVICE_NAME']).toBe('environment-service')
  globalThis.fetch = (input, init) => nativeFetch(input, init)
  const traces = await Promise.all(
    ['one', 'two'].map((name) =>
      withSpan(name, {}, async (span) => {
        const response = await fetch(`${origin}/${name}`)
        const body = (await response.json()) as { traceparent: string }
        const traceId = span.spanContext().traceId
        expect(body.traceparent.split('-')[1]).toBe(traceId)
        expect(response.headers.get('x-trace-id')).toBe(traceId)
        const serverSpanId = response.headers.get('x-span-id')
        expect(serverSpanId).toMatch(/^[a-f0-9]{16}$/u)
        return {
          traceId,
          serverSpanId,
          parentSpanId: body.traceparent.split('-')[2],
        }
      }),
    ),
  )
  await processor.forceFlush()
  expect(new Set(traces.map(({ traceId }) => traceId)).size).toBe(2)
  for (const { serverSpanId, parentSpanId } of traces) {
    const serverSpan = exporter
      .getFinishedSpans()
      .find((span) => span.spanContext().spanId === serverSpanId)
    expect(serverSpan?.parentSpanContext?.spanId).toBe(parentSpanId)
    expect(serverSpan?.resource.attributes['service.name']).toBe(
      'configured-service',
    )
  }
})

test('keeps propagation restrictions when tracing network requests', async () => {
  await withSpan('restricted', {}, async () => {
    const response = await fetch(`${origin}/private`)
    expect(await response.json()).toEqual({ traceparent: null })
  })
})

test('redacts preview credentials from HTTP and Next span attributes before exporting', async () => {
  await fetch(
    `${origin}/api/rblocks/preview?accessToken=preview-secret-token&next=/about`,
  )
  await withSpan(
    'next-preview-request',
    {
      'http.target':
        '/api/rblocks/preview?accessToken=preview-secret-token&next=/about',
    },
    (span) => {
      span.setAttribute(
        'url.query',
        'accessToken=preview-secret-token&next=/about',
      )
    },
  )
  await processor.forceFlush()
  const attributes = exporter.getFinishedSpans().map((span) => span.attributes)
  expect(JSON.stringify(attributes)).not.toContain('preview-secret-token')
  expect(JSON.stringify(attributes)).toContain(
    'accessToken=[REDACTED]&next=/about',
  )
})

test('propagates an unsampled parent without forcing sampling', async () => {
  const parent = {
    traceId: '12345678901234567890123456789012',
    spanId: '1234567890123456',
    traceFlags: 0,
  }
  await context.with(trace.setSpanContext(ROOT_CONTEXT, parent), async () => {
    const response = await fetch(`${origin}/unsampled`)
    const body = (await response.json()) as { traceparent: string }
    expect(body.traceparent).toMatch(
      new RegExp(`^00-${parent.traceId}-[a-f0-9]{16}-00$`, 'u'),
    )
    expect(response.headers.get('x-trace-id')).toBe(parent.traceId)
  })
})
