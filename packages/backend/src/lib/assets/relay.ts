import { createHash } from 'node:crypto'

import { imgproxyFetchUrl } from './imgproxy.js'

interface RelayOptions {
  ifNoneMatch: string | undefined
  cacheControl: string
  fallbackContentType: string
  headers?: Record<string, string>
}

const SANDBOX_HEADERS = {
  'content-security-policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
  'x-content-type-options': 'nosniff',
}

/** Streams a sandboxed imgproxy rendition under an ETag bound to the signed `target`, so a changed rendition never revalidates. */
export async function relayImgproxy(
  target: string,
  { ifNoneMatch, cacheControl, fallbackContentType, headers }: RelayOptions,
) {
  const tag = createHash('sha256')
    .update(target)
    .digest('base64url')
    .slice(0, 16)
  const opaque = new RegExp(`"${tag}\\.([^"]*)"`, 'u').exec(
    ifNoneMatch ?? '',
  )?.[1]
  const upstream = await fetch(imgproxyFetchUrl(target), {
    headers: opaque === undefined ? {} : { 'if-none-match': `"${opaque}"` },
  })

  const etag = upstream.headers.get('etag')
  const shared = {
    'cache-control': cacheControl,
    ...(etag
      ? { etag: `"${tag}.${etag.replaceAll(/^(?:W\/)?"|"$/gu, '')}"` }
      : {}),
  }
  if (upstream.status === 304) {
    return new Response(null, { status: 304, headers: shared })
  }
  if (!upstream.ok || !upstream.body) {
    return new Response('Not Found', { status: 404 })
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      ...shared,
      ...headers,
      ...SANDBOX_HEADERS,
      'content-type':
        upstream.headers.get('content-type') ?? fallbackContentType,
    },
  })
}
