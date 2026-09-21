interface RelayOptions {
  ifNoneMatch: string | undefined
  cacheControl: string
  fallbackContentType: string
  headers?: Record<string, string>
}

/** Streams an imgproxy rendition back, passing its ETag through so revalidation stays cheap. */
export async function relayImgproxy(
  target: string,
  { ifNoneMatch, cacheControl, fallbackContentType, headers }: RelayOptions,
) {
  const upstream = await fetch(target, {
    headers: ifNoneMatch ? { 'if-none-match': ifNoneMatch } : {},
  })

  const etag = upstream.headers.get('etag')
  const shared = {
    'cache-control': cacheControl,
    ...(etag ? { etag } : {}),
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
      'content-type':
        upstream.headers.get('content-type') ?? fallbackContentType,
    },
  })
}
