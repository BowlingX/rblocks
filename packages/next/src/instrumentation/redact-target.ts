import type { Configuration } from '@vercel/otel'

import { REDACTED_QUERY_PARAMS } from '@rblocks/core/observability'

type SpanProcessor = Exclude<
  NonNullable<Configuration['spanProcessors']>[number],
  string
>

const TARGET = 'http.target'

function redactQuery(target: string) {
  const [path, query] = target.split('?', 2)
  if (!query) return target
  const params = new URLSearchParams(query)
  for (const name of REDACTED_QUERY_PARAMS) {
    if (params.has(name)) params.set(name, 'REDACTED')
  }
  return `${path}?${params}`
}

/** Next.js records the whole request URL on a span of its own, which the HTTP instrumentation cannot redact. */
export const redactRequestTarget: SpanProcessor = {
  onStart: () => {},
  onEnding(span) {
    const target = span.attributes[TARGET]
    if (typeof target === 'string') {
      span.setAttribute(TARGET, redactQuery(target))
    }
  },
  onEnd: () => {},
  forceFlush: () => Promise.resolve(),
  shutdown: () => Promise.resolve(),
}
