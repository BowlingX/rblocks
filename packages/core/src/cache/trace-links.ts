import {
  context,
  isSpanContextValid,
  type Link,
  propagation,
  ROOT_CONTEXT,
  type SpanContext,
  trace,
} from '@opentelemetry/api'

const MAX_LINKS = 32

/** How many tags a span lists; a revalidation can name far more. */
export const TRACED_TAGS = 100

/** The active span's trace context as a W3C `traceparent`, for work another instance picks up; empty without one. */
export function activeTraceparent() {
  const carrier: { traceparent?: string } = {}
  propagation.inject(context.active(), carrier)
  return carrier.traceparent ?? ''
}

/** The spans that queued work which runs later in a trace of its own, so the span doing it can link back to them. Keeps the latest 32. */
export class PendingLinks {
  #links: Link[] = []

  add(spanContext: SpanContext | undefined) {
    if (!spanContext || !isSpanContextValid(spanContext)) return
    this.#links = [
      ...this.#links.slice(1 - MAX_LINKS),
      { context: spanContext },
    ]
  }

  addActive() {
    this.add(trace.getSpanContext(context.active()))
  }

  addTraceparent(traceparent: string) {
    const carrier = { traceparent }
    this.add(trace.getSpanContext(propagation.extract(ROOT_CONTEXT, carrier)))
  }

  take() {
    const links = this.#links
    this.#links = []
    return links
  }
}
