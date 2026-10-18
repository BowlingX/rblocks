import type { ServerContext } from '@modelcontextprotocol/server'

import {
  context,
  isSpanContextValid,
  propagation,
  SpanKind,
  trace,
  type Attributes,
  type Span,
  type TextMapGetter,
} from '@opentelemetry/api'
import { withSpan } from '@rblocks/core/observability'

const metadataGetter: TextMapGetter<Record<string, unknown>> = {
  keys: Object.keys,
  get: (carrier, key) => {
    const value = carrier[key]
    return typeof value === 'string' ? value : undefined
  },
}

export function withMcpSpan<T>(
  method: string,
  ctx: ServerContext,
  attributes: Attributes,
  run: (span: Span) => Promise<T> | T,
) {
  const active = context.active()
  const ambient = trace.getSpanContext(active)
  const http =
    ambient && isSpanContextValid(ambient)
      ? active
      : propagation.extract(
          active,
          Object.fromEntries(ctx.http?.req?.headers ?? []),
        )
  const parent = propagation.extract(
    http,
    ctx.mcpReq._meta ?? {},
    metadataGetter,
  )
  const remote = trace.getSpanContext(parent)
  const links =
    ambient &&
    isSpanContextValid(ambient) &&
    remote &&
    (ambient.traceId !== remote.traceId || ambient.spanId !== remote.spanId)
      ? [{ context: ambient }]
      : []
  const tool = attributes['gen_ai.tool.name']
  return context.with(parent, () =>
    withSpan(
      tool ? `${method} ${tool}` : method,
      {
        'mcp.method.name': method,
        'jsonrpc.request.id': ctx.mcpReq.id?.toString(),
        ...attributes,
      },
      run,
      { kind: SpanKind.SERVER, links },
    ),
  )
}
