import {
  LookupError,
  type LookupResponse,
  type LookupTransport,
} from './types.js'

/** Sends lookup requests to the app's lookup route; aborting `signal` cancels the request. */
export function createFetchLookupTransport(url: string): LookupTransport {
  return async (request, signal) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      credentials: 'same-origin',
      signal,
    })
    if (!response.ok) {
      const failure = (await response.json().catch(() => null)) as {
        error?: string
      } | null
      throw new LookupError(
        failure?.error ?? `Lookup request failed (${response.status}).`,
        response.status,
      )
    }
    return (await response.json()) as LookupResponse
  }
}
