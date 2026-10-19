import { isSpanContextValid, trace, type Span } from '@opentelemetry/api'

/** Response headers carrying the trace and span id; expose them for browser clients. */
export const TRACE_RESPONSE_HEADERS = ['x-trace-id', 'x-span-id'] as const

export function traceResponseHeaders(
  span: Span | undefined = trace.getActiveSpan(),
): Record<string, string> {
  const context = span?.spanContext()
  return context && isSpanContextValid(context)
    ? { 'x-trace-id': context.traceId, 'x-span-id': context.spanId }
    : {}
}
