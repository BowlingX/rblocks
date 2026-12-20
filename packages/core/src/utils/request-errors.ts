import { NetworkRequestError } from '#utils/network-request-error.js'

const RATE_LIMIT_FALLBACK_MS = 5000

/** A server answered a request with a failure `status`. */
export class HttpRequestError extends Error {
  readonly status: number
  /** How long the server asked callers to wait, from `Retry-After` or `X-Retry-After`; null when it named no wait. */
  readonly retryAfterMs: number | null

  constructor(message: string, status: number, retryAfterMs: number | null) {
    super(message)
    this.name = 'HttpRequestError'
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

function parseRetryAfter(value: string, now: number) {
  const seconds = Number(value)
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000)
  const date = Date.parse(value)
  return Number.isNaN(date) ? null : Math.max(0, date - now)
}

/** The wait a failed `response` names in `Retry-After`, or in `X-Retry-After` as better-auth sends it. */
export function retryAfterMsOf(
  response: Pick<Response, 'headers'>,
  now = Date.now(),
) {
  const value =
    response.headers.get('retry-after') ?? response.headers.get('x-retry-after')
  return value ? parseRetryAfter(value, now) : null
}

/**
 * Whether a request failure may pass on its own: no answer at all, a 5xx, or a
 * rate limit. Anything else (a 4xx, a response carrying errors, a malformed
 * body) is a definitive answer.
 */
export function isTransientRequestError(error: unknown) {
  if (error instanceof NetworkRequestError) return true
  return (
    error instanceof HttpRequestError &&
    (error.status === 429 || error.status >= 500)
  )
}

/** How long to hold off before asking again; null when `error` is no rate limit and named no wait. */
export function retryAfterOf(error: unknown) {
  if (!(error instanceof HttpRequestError)) return null
  if (error.retryAfterMs !== null) return error.retryAfterMs
  return error.status === 429 ? RATE_LIMIT_FALLBACK_MS : null
}

/** How long a rate limit asks to hold off; null when `error` is no rate limit. */
export function rateLimitWaitOf(error: unknown) {
  return error instanceof HttpRequestError && error.status === 429
    ? retryAfterOf(error)
    : null
}
