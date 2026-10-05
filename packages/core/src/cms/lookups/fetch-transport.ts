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
  const send = async (body: string, signal: AbortSignal) =>
    fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${await tokens.getAccessToken()}`,
      },
      body,
      signal,
    })
  return async (request, signal) => {
    const body = JSON.stringify(request)
    let response = await send(body, signal)
    if (response.status === 401) {
      tokens.invalidate()
      response = await send(body, signal)
    }
    if (!response.ok) throw await failure(response)
    return (await response.json()) as LookupResponse
  }
}
