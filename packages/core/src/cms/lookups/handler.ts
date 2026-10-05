import { createLocalLookupTransport } from './local-transport.js'
import {
  LookupError,
  type LookupRegistry,
  type LookupRequest,
} from './types.js'

export interface LookupHandlerOptions {
  /** The app's public origin; behind a proxy `request.url` may carry an internal host. */
  origin: string
}

const CLIENT_CLOSED = 499

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { 'cache-control': 'no-store' },
  })
}

/** Not authentication: it only keeps other sites from driving the lookup from a visitor's browser. */
function isSameOrigin(request: Request, origin: string) {
  const site = request.headers.get('sec-fetch-site')
  if (site) return site === 'same-origin'
  const from = request.headers.get('origin')
  return !from || from === origin || from === new URL(request.url).origin
}

function failure(error: unknown, signal: AbortSignal) {
  if (signal.aborted) return json({ error: 'Request aborted.' }, CLIENT_CLOSED)
  const known =
    error instanceof LookupError
      ? error
      : new LookupError('Lookup failed.', 500, { cause: error })
  if (known.status >= 500)
    console.error('[rblocks] lookup failed:', known.cause)
  return json({ error: known.message }, known.status)
}

/** Answers the editor's lookup requests (POST JSON) with the registered resolvers. */
export function createLookupHandler(
  registry: LookupRegistry,
  options: LookupHandlerOptions,
) {
  const transport = createLocalLookupTransport(registry)
  return async (request: Request) => {
    if (!isSameOrigin(request, options.origin)) {
      return json({ error: 'Cross-site lookup requests are refused.' }, 403)
    }
    const body: unknown = await request.json().catch(() => null)
    try {
      return json(await transport(body as LookupRequest, request.signal), 200)
    } catch (error) {
      return failure(error, request.signal)
    }
  }
}
