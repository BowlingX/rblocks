import { diagnostics } from '#observability'

import { createLocalLookupTransport } from './local-transport.js'
import {
  LookupError,
  type LookupRegistry,
  type LookupRequest,
} from './types.js'

export interface LookupHandlerOptions {
  /** Whether the request may run lookups, e.g. because it carries a verified bearer token; refused requests get a 401. */
  authorize: (request: Request) => Promise<boolean>
}

const CLIENT_CLOSED = 499

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { 'cache-control': 'no-store' },
  })
}

function failure(error: unknown, signal: AbortSignal) {
  if (signal.aborted) return json({ error: 'Request aborted.' }, CLIENT_CLOSED)
  const known =
    error instanceof LookupError
      ? error
      : new LookupError('Lookup failed.', 500, { cause: error })
  if (known.status >= 500)
    diagnostics.error({ err: known.cause }, 'Lookup failed')
  return json({ error: known.message }, known.status)
}

/** Answers the editor's lookup requests (POST JSON) with the registered resolvers. */
export function createLookupHandler(
  registry: LookupRegistry,
  options: LookupHandlerOptions,
) {
  const transport = createLocalLookupTransport(registry)
  return async (request: Request) => {
    if (!(await options.authorize(request))) {
      return json({ error: 'Sign in to use lookups.' }, 401)
    }
    const body: unknown = await request.json().catch(() => null)
    try {
      return json(await transport(body as LookupRequest, request.signal), 200)
    } catch (error) {
      return failure(error, request.signal)
    }
  }
}
