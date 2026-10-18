import { isSpanContextValid, trace, type Span } from '@opentelemetry/api'

export function traceResponseHeaders(
  span: Span | undefined = trace.getActiveSpan(),
): Record<string, string> {
  const context = span?.spanContext()
  return context && isSpanContextValid(context)
    ? { 'x-trace-id': context.traceId, 'x-span-id': context.spanId }
    : {}
}
