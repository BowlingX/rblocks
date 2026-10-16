import type { TokenClient } from '#utils/cached-token-client.js'

import {
  LookupError,
  type LookupResponse,
  type LookupTransport,
} from './types.js'

async function failure(response: Response) {
  const body = (await response.json().catch(() => null)) as {
    error?: string
  } | null
  return new LookupError(
    body?.error ?? `Lookup request failed (${response.status}).`,
    response.status,
  )
}

/** Sends lookup requests to the app's lookup route with a bearer token, replacing a refused token once; aborting `signal` cancels the request. */
export function createFetchLookupTransport(
  url: string,
  tokens: Pick<TokenClient, 'getAccessToken' | 'invalidate'>,
): LookupTransport {
  const send = async (body: string, signal: AbortSignal) => {
    const token = await tokens.getAccessToken()
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body,
      signal,
    })
    return { token, response }
  }
  return async (request, signal) => {
    const body = JSON.stringify(request)
    const first = await send(body, signal)
    let response = first.response
    if (response.status === 401) {
      tokens.invalidate(first.token)
      response = (await send(body, signal)).response
    }
    if (!response.ok) throw await failure(response)
    return (await response.json()) as LookupResponse
  }
}
