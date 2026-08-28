import type { ClientMetadataResourceFetch } from '@better-auth/oauth-provider'

import { isPublicRoutableHost } from '@better-auth/core/utils/host'
import { lookup } from 'node:dns/promises'
import { request } from 'node:https'
import { isIP } from 'node:net'
import { Readable } from 'node:stream'

const BODYLESS_STATUSES = new Set([204, 205, 304])

function responseHeaders(
  headers: Record<string, string | string[] | undefined>,
) {
  const result = new Headers()
  for (const [name, value] of Object.entries(headers)) {
    if (Array.isArray(value))
      for (const item of value) result.append(name, item)
    else if (value !== undefined) result.append(name, value)
  }
  return result
}

function whenAborted(signal: AbortSignal) {
  return new Promise<never>((_, reject) => {
    if (signal.aborted) return reject(signal.reason as Error)
    signal.addEventListener('abort', () => reject(signal.reason as Error), {
      once: true,
    })
  })
}

function bareHostname(url: URL) {
  return url.hostname.replaceAll(/^\[|\]$/gu, '')
}

/** Replaces `@better-auth/cimd/node`, whose pinned lookup answers with a bare address where Node 20+ expects an array. */
export const fetchClientMetadataResource: ClientMetadataResourceFetch = async (
  input,
  init,
) => {
  const webRequest = new Request(input, init)
  const url = new URL(webRequest.url)

  if (url.protocol !== 'https:') {
    throw new TypeError('client metadata documents must be fetched over https')
  }
  if (webRequest.method !== 'GET' && webRequest.method !== 'HEAD') {
    throw new TypeError('client metadata documents are read-only')
  }

  const host = bareHostname(url)
  const addresses = await Promise.race([
    lookup(host, { all: true, verbatim: true }),
    whenAborted(webRequest.signal),
  ])
  if (addresses.length === 0) {
    throw new TypeError('metadata hostname returned no DNS addresses')
  }
  for (const address of addresses) {
    if (!isPublicRoutableHost(address.address)) {
      throw new TypeError(
        'metadata hostname must resolve only to public-routable addresses',
      )
    }
  }
  const pinned = addresses[0]!

  const headers = Object.fromEntries(webRequest.headers.entries())
  headers['host'] = url.host

  return new Promise<Response>((resolve, reject) => {
    const outgoing = request(
      url,
      {
        agent: false,
        headers,
        method: webRequest.method,
        servername: isIP(host) === 0 ? url.hostname : undefined,
        signal: webRequest.signal,
        lookup: (_hostname, options, callback) =>
          (options as { all?: boolean }).all
            ? callback(null, [pinned] as never)
            : callback(null, pinned.address as never, pinned.family),
      },
      (response) => {
        const status = response.statusCode ?? 500
        let built: Response
        try {
          built = new Response(
            webRequest.method === 'HEAD' || BODYLESS_STATUSES.has(status)
              ? null
              : (Readable.toWeb(response) as ReadableStream<Uint8Array>),
            {
              headers: responseHeaders(response.headers),
              status,
              statusText: response.statusMessage,
            },
          )
        } catch (error) {
          // The origin controls the status line and headers, and a throw in
          // this listener would surface as an uncaught exception.
          response.destroy()
          reject(error as Error)
          return
        }
        resolve(built)
      },
    )
    outgoing.once('error', reject)
    outgoing.end()
  })
}
