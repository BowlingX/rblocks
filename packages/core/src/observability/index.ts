import type { OperationDefinitionNode } from 'graphql'

import {
  context,
  ROOT_CONTEXT,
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
export {
  TRACE_RESPONSE_HEADERS,
  traceResponseHeaders,
} from '#observability/headers.js'

const tracer = trace.getTracer(packageJson.name, packageJson.version)

export const getTracer = () => tracer
export function recordError(span: Span, error: unknown) {
  span.setStatus({ code: SpanStatusCode.ERROR })
  span.recordException(error instanceof Error ? error : String(error))
}

/** Query parameters that carry credentials, for `redactedQueryParamsServer` of `@opentelemetry/instrumentation-http`, whose built-in list it repeats. */
export const REDACTED_QUERY_PARAMS = [
  'sig',
  'Signature',
  'AWSAccessKeyId',
  'X-Goog-Signature',
  'X-Amz-Signature',
  'X-Amz-Credential',
  'X-Amz-Security-Token',
  'token',
  'code',
  'state',
]

/** `@opentelemetry/instrumentation-ioredis` settings: only commands under an active span, by name, without arguments, keys or payloads. */
export const IOREDIS_INSTRUMENTATION_CONFIG = {
  requireParentSpan: true,
  dbStatementSerializer: (command: string) => command,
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

/** Runs `run` in a span that starts a trace of its own, for work that outlives the request or job that caused it: link that cause through `options.links`. */
export function withRootSpan<T>(
  name: string,
  attributes: Attributes,
  run: (span: Span) => Promise<T> | T,
  options: Omit<SpanOptions, 'root'> = {},
): Promise<T> {
  return context.with(ROOT_CONTEXT, () =>
    withSpan(name, attributes, run, options),
  )
}

/** GraphQL semantic-convention attributes, shared by client and server spans. */
export const graphqlOperationAttributes = (
  operation: OperationDefinitionNode | null | undefined,
) => ({
  'graphql.operation.name': operation?.name?.value ?? 'anonymous',
  'graphql.operation.type': operation?.operation ?? 'query',
})

export function traceEvent(name: string, attributes: Attributes) {
  trace.getActiveSpan()?.addEvent(name, attributes)
}
