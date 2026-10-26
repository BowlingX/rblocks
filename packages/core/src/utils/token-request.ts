import { hasStringFields } from './has-string-fields.js'
import { fetchResponse } from './network-request-error.js'
import { processShared } from './process-shared.js'
import {
  HttpRequestError,
  rateLimitWaitOf,
  retryAfterMsOf,
} from './request-errors.js'

interface TokenRequestFailure {
  status: number
  statusText: string
  oauthError: string | null
  retryAfterMs: number | null
}

/** A token endpoint answered without a token; `oauthError` is the RFC 6749 `error` code, such as `invalid_scope`. */
export class TokenRequestError extends HttpRequestError {
  readonly oauthError: string | null

  constructor(label: string, failure: TokenRequestFailure) {
    const reason = failure.oauthError ?? failure.statusText
    const retry =
      failure.retryAfterMs === null
        ? ''
        : `, retry in ${Math.ceil(failure.retryAfterMs / 1000)} s`
    super(
      `${label} failed: ${failure.status}${reason ? ` ${reason}` : ''}${retry}`,
      failure.status,
      failure.retryAfterMs,
    )
    this.name = 'TokenRequestError'
    this.oauthError = failure.oauthError
  }
}

async function tokenRequestError(
  label: string,
  response: Response,
  now: number,
) {
  const body: unknown = await response.json().catch(() => null)
  return new TokenRequestError(label, {
    status: response.status,
    statusText: response.statusText,
    oauthError: hasStringFields(body, ['error']) ? body.error : null,
    retryAfterMs: retryAfterMsOf(response, now),
  })
}

/**
 * Sends a request to the token `endpoint` and throws a {@link TokenRequestError}
 * when it answers without a token. A rate limit holds off every request to
 * `endpoint` in this process until its wait has passed, since the
 * authorization server limits the endpoint, not a single client.
 */
export async function requestToken(
  label: string,
  endpoint: string,
  send: () => Promise<Response>,
  now: () => number = Date.now,
) {
  const holds = processShared(
    'token-endpoint-holds',
    null,
    () => new Map<string, number>(),
  )
  const heldMs = (holds.get(endpoint) ?? 0) - now()
  if (heldMs > 0) {
    throw new TokenRequestError(label, {
      status: 429,
      statusText: 'Too Many Requests',
      oauthError: null,
      retryAfterMs: heldMs,
    })
  }
  const response = await fetchResponse(label, send)
  if (response.ok) return response
  const error = await tokenRequestError(label, response, now())
  const waitMs = rateLimitWaitOf(error)
  if (waitMs !== null) holds.set(endpoint, now() + waitMs)
  throw error
}
