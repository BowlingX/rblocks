import type { FetchInstrumentationConfig } from '@vercel/otel'

import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'
import { IORedisInstrumentation } from '@opentelemetry/instrumentation-ioredis'
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici'
import {
  IOREDIS_INSTRUMENTATION_CONFIG,
  REDACTED_QUERY_PARAMS,
  traceResponseHeaders,
} from '@rblocks/core/observability'

function matches(url: string, patterns: (string | RegExp)[] = []) {
  return patterns.some((pattern) =>
    typeof pattern === 'string'
      ? pattern === '*' || url.startsWith(pattern)
      : pattern.test(url),
  )
}

export function httpInstrumentations(config: FetchInstrumentationConfig) {
  return [
    new HttpInstrumentation({
      disableOutgoingRequestInstrumentation: true,
      redactedQueryParamsServer: REDACTED_QUERY_PARAMS,
      ignoreIncomingRequestHook: (request) =>
        request.url?.split('?')[0] === '/healthz' ||
        request.url?.startsWith('/_next/') === true,
      responseHook: (span, response) => {
        if (!('setHeader' in response)) return
        response.setMaxListeners(response.getMaxListeners() + 1)
        if (response.headersSent) return
        for (const [name, value] of Object.entries(traceResponseHeaders(span)))
          response.setHeader(name, value)
      },
    }),
    new UndiciInstrumentation({
      requireParentforSpans: true,
      ignoreRequestHook: ({ origin, path }) => {
        const url = new URL(path, origin).href
        return (
          !matches(url, config.propagateContextUrls) ||
          matches(url, config.dontPropagateContextUrls) ||
          matches(url, config.ignoreUrls)
        )
      },
    }),
    new IORedisInstrumentation(IOREDIS_INSTRUMENTATION_CONFIG),
  ]
}
