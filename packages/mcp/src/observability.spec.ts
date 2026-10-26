import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import type { Server } from 'node:http'

import {
  CLIENT_CAPABILITIES_META_KEY,
  CLIENT_INFO_META_KEY,
  createMcpHandler,
  McpServer,
  PROTOCOL_VERSION_META_KEY,
} from '@modelcontextprotocol/server'
import {
  context,
  propagation,
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  trace,
} from '@opentelemetry/api'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import { W3CTraceContextPropagator } from '@opentelemetry/core'
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici'
import {
  BasicTracerProvider,
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base'
import { logger } from '@rblocks/core/logger'
import { configureInputCapture, withSpan } from '@rblocks/core/observability'
import { parse } from 'graphql'
import { createServer } from 'node:http'
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest'
import * as z from 'zod'

import { stubCredential } from '#auth/__fixtures__/credential.js'
import { createGraphQLClient } from '#graphql/client.js'
import { ToolServer } from '#tools/guard.js'
import { errorResult, jsonResult } from '#tools/result.js'

const exporter = new InMemorySpanExporter()
const provider = new BasicTracerProvider({
  spanProcessors: [new SimpleSpanProcessor(exporter)],
})
const undici = new UndiciInstrumentation({ requireParentforSpans: true })
const parent = '00-12345678901234567890123456789012-1234567890123456-01'
const definition = { title: 'Trace test', description: 'Trace test' }
const query: TypedDocumentNode<
  { value: string },
  Record<string, never>
> = parse('query McpTrace { value }')
let server: Server
let endpoint: string
const received: string[] = []

beforeAll(async () => {
  context.setGlobalContextManager(
    new AsyncLocalStorageContextManager().enable(),
  )
  trace.setGlobalTracerProvider(provider)
  propagation.setGlobalPropagator(new W3CTraceContextPropagator())
  undici.setTracerProvider(provider)
  undici.enable()
  server = createServer((request, response) => {
    received.push(String(request.headers['traceparent']))
    const remote = propagation.extract(ROOT_CONTEXT, request.headers)
    void context.with(remote, () =>
      withSpan('backend', {}, () => {
        response.setHeader('content-type', 'application/json')
        response.end(JSON.stringify({ data: { value: 'ok' } }))
      }),
    )
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string')
    throw new Error('Missing server address')
  endpoint = `http://127.0.0.1:${address.port}/graphql`
})

afterEach(() => {
  exporter.reset()
  received.length = 0
  configureInputCapture(false)
  vi.restoreAllMocks()
})

afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
  undici.disable()
  await provider.shutdown()
  context.disable()
  trace.disable()
  propagation.disable()
})

function handler(register: (tools: ToolServer) => void) {
  return createMcpHandler(() => {
    const mcp = new McpServer({ name: 'tracing-test', version: '1.0.0' })
    register(new ToolServer(mcp))
    return mcp
  })
}

function post(
  mcp: ReturnType<typeof handler>,
  method: string,
  params: Record<string, unknown>,
  {
    legacy = false,
    headers = {},
  }: { legacy?: boolean; headers?: HeadersInit } = {},
) {
  return mcp.fetch(
    new Request('https://mcp.test/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        ...(!legacy && {
          'mcp-method': method,
          'mcp-protocol-version': '2026-07-28',
        }),
        ...(typeof params['name'] === 'string' && {
          'mcp-name': params['name'],
        }),
        ...Object.fromEntries(new Headers(headers)),
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'trace-request',
        method,
        params: {
          ...params,
          _meta: {
            ...(!legacy && {
              [PROTOCOL_VERSION_META_KEY]: '2026-07-28',
              [CLIENT_INFO_META_KEY]: { name: 'test', version: '1.0.0' },
              [CLIENT_CAPABILITIES_META_KEY]: {},
            }),
            ...(params['_meta'] as Record<string, unknown> | undefined),
          },
        },
      }),
    }),
  )
}

test.each([false, true])(
  'continues MCP metadata through GraphQL and HTTP (legacy: %s)',
  async (legacy) => {
    configureInputCapture(true)
    const gql = createGraphQLClient({
      endpoint,
      authInfo: { token: 'private-bearer', clientId: 'agent', scopes: [] },
      backendCredentials: () =>
        Promise.resolve(stubCredential('private-bearer')),
    })
    const mcp = handler((tools) => {
      tools.registerTool('query', definition, async () =>
        jsonResult(await gql(query, {})),
      )
    })
    await withSpan('http-request', {}, async () => {
      const response = await post(
        mcp,
        'tools/call',
        {
          name: 'query',
          _meta: { traceparent: parent, tracestate: 'test=vendor' },
        },
        { legacy },
      )
      expect(response.status).toBe(200)
      expect(await response.text()).toContain('ok')
    })
    const spans = exporter.getFinishedSpans()
    const tool = spans.find((span) => span.name === 'tools/call query')!
    const graphql = spans.find(
      (span) => span.name === 'rblocks.graphql.request',
    )!
    const http = spans.find((span) => span.name === 'http-request')!
    const backend = spans.find((span) => span.name === 'backend')!
    expect(tool.kind).toBe(SpanKind.SERVER)
    expect(tool.attributes['gen_ai.tool.call.arguments']).toBeUndefined()
    expect(tool.parentSpanContext).toMatchObject({
      traceId: parent.split('-')[1],
      spanId: parent.split('-')[2],
      isRemote: true,
    })
    expect(tool.spanContext().traceState?.serialize()).toBe('test=vendor')
    expect(tool.links[0]?.context.spanId).toBe(http.spanContext().spanId)
    expect(graphql.parentSpanContext?.spanId).toBe(tool.spanContext().spanId)
    expect(backend.spanContext().traceId).toBe(tool.spanContext().traceId)
    expect(received[0]?.split('-')[1]).toBe(tool.spanContext().traceId)
    expect(JSON.stringify(spans.map((span) => span.attributes))).not.toContain(
      'private-bearer',
    )
  },
)

test('keeps concurrent HTTP parents isolated and captures only opted-in, redacted arguments', async () => {
  const mcp = handler((tools) => {
    tools.registerTool(
      'echo',
      {
        ...definition,
        inputSchema: z.object({ name: z.string(), token: z.string() }),
      },
      async (args) => {
        await Promise.resolve()
        return jsonResult(args)
      },
    )
  })
  async function call(name: string) {
    await withSpan(name, {}, async () => {
      const response = await post(mcp, 'tools/call', {
        name: 'echo',
        arguments: { name, token: 'private-input' },
        _meta: { traceparent: 'invalid' },
      })
      await response.text()
    })
  }
  await call('disabled')
  expect(
    exporter.getFinishedSpans()[0]?.attributes['gen_ai.tool.call.arguments'],
  ).toBeUndefined()
  exporter.reset()
  configureInputCapture(true)
  await Promise.all(['one', 'two'].map(call))
  const spans = exporter.getFinishedSpans()
  for (const name of ['one', 'two']) {
    const http = spans.find((span) => span.name === name)!
    const tool = spans.find(
      (span) => span.parentSpanContext?.spanId === http.spanContext().spanId,
    )!
    expect(tool.attributes['gen_ai.tool.call.arguments']).toBe(
      JSON.stringify({ name, token: '[Redacted]' }),
    )
    expect(tool.links).toEqual([])
  }
})

test('records returned and thrown tool failures without changing MCP results', async () => {
  const logs = vi.spyOn(logger, 'error').mockImplementation(() => {})
  const mcp = handler((tools) => {
    tools.registerTool('throw', definition, () => {
      throw new Error('private failure')
    })
    tools.registerTool('refuse', definition, () => errorResult('Refused'))
  })
  await Promise.all(
    ['throw', 'refuse'].map(async (name) => {
      const response = await post(mcp, 'tools/call', { name })
      const body = await response.text()
      expect(body).toContain('"isError":true')
      expect(body).not.toContain('private failure')
    }),
  )
  const spans = exporter.getFinishedSpans()
  expect(spans).toHaveLength(2)
  expect(spans.every((span) => span.status.code === SpanStatusCode.ERROR)).toBe(
    true,
  )
  expect(
    spans.find((span) => span.name === 'tools/call throw')?.events[0]?.name,
  ).toBe('exception')
  expect(logs).toHaveBeenCalledOnce()
})

test('keeps a resource span open until its streamed read completes and extracts HTTP context', async () => {
  const pending = Promise.withResolvers<void>()
  const mcp = handler((tools) => {
    tools.registerResource('preview', 'ui://test/preview', {}, async (uri) => {
      await pending.promise
      return { contents: [{ uri: uri.href, text: 'preview' }] }
    })
  })
  const response = await post(
    mcp,
    'resources/read',
    {
      uri: 'ui://test/preview',
    },
    { legacy: true, headers: { traceparent: parent } },
  )
  expect(exporter.getFinishedSpans()).toHaveLength(0)
  pending.resolve()
  expect(await response.text()).toContain('preview')
  const span = exporter.getFinishedSpans()[0]!
  expect(span.name).toBe('resources/read')
  expect(span.attributes['mcp.resource.uri']).toBe('ui://test/preview')
  expect(span.parentSpanContext?.traceId).toBe(parent.split('-')[1])
})

test('respects an unsampled MCP parent', async () => {
  let flags: number | undefined
  const mcp = handler((tools) => {
    tools.registerTool('noop', definition, () => {
      flags = trace.getActiveSpan()?.spanContext().traceFlags
      return jsonResult({ ok: true })
    })
  })
  const response = await post(mcp, 'tools/call', {
    name: 'noop',
    _meta: { traceparent: `${parent.slice(0, -2)}00` },
  })
  await response.text()
  expect(flags).toBe(0)
  expect(exporter.getFinishedSpans()).toHaveLength(0)
})
