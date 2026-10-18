import {
  SpanStatusCode,
  trace,
  type Attributes,
  type Span,
  type SpanOptions,
} from '@opentelemetry/api'

import packageJson from '#package.json' with { type: 'json' }

export {
  diagnostics,
  configureDiagnostics,
} from '#observability/diagnostics.js'
export { captureInput, configureInputCapture } from '#observability/inputs.js'
export { traceResponseHeaders } from '#observability/headers.js'

export const getTracer = () =>
  trace.getTracer(packageJson.name, packageJson.version)
export function recordError(span: Span, error: unknown) {
  span.setStatus({ code: SpanStatusCode.ERROR })
  span.recordException(error instanceof Error ? error : String(error))
}

export function withSpan<T>(
  name: string,
  attributes: Attributes,
  run: (span: Span) => Promise<T> | T,
  options: SpanOptions = {},
): Promise<T> {
  return getTracer().startActiveSpan(
    name,
    { ...options, attributes },
    async (span) => {
      try {
        return await run(span)
      } catch (error) {
        recordError(span, error)
        throw error
      } finally {
        span.end()
      }
    },
  )
}

export function traceEvent(name: string, attributes: Attributes) {
  trace.getActiveSpan()?.addEvent(name, attributes)
}
