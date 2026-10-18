import type { SpanProcessor } from '@opentelemetry/sdk-trace-base'

/** Runs before exporters, including for Next's own spans that contain the raw request URL. */
export const previewRedaction: SpanProcessor = {
  onStart: () => {},
  onEnd: (span) => {
    for (const [key, value] of Object.entries(span.attributes)) {
      if (typeof value === 'string') {
        span.attributes[key] = value.replaceAll(
          /(^|[?&])(accessToken=)[^&#\s]*/giu,
          '$1$2[REDACTED]',
        )
      }
    }
  },
  forceFlush: () => Promise.resolve(),
  shutdown: () => Promise.resolve(),
}
