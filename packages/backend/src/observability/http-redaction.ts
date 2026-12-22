import type { HttpInstrumentationConfig } from '@opentelemetry/instrumentation-http'

import { REDACTED_QUERY_PARAMS } from '@rblocks/core/observability'

const PATH_SECRET = /^(\/api\/auth\/reset-password\/)[^/?]+/u

/** Keeps credentials that travel in a URL out of the spans of incoming requests. */
export const HTTP_REDACTION = {
  redactedQueryParamsServer: REDACTED_QUERY_PARAMS,
  startIncomingSpanHook: (request) => {
    const path = request.url?.split('?')[0] ?? ''
    return PATH_SECRET.test(path)
      ? { 'url.path': path.replace(PATH_SECRET, '$1REDACTED') }
      : {}
  },
} satisfies HttpInstrumentationConfig
