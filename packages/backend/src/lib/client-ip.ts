export const FORWARDED_FOR_HEADER = 'x-forwarded-for'

export function withClientIp(
  request: Request,
  peer: string | undefined,
  trustedProxies: readonly string[],
) {
  if (!peer) return request
  const headers = new Headers(request.headers)
  if (trustedProxies.length === 0) headers.set(FORWARDED_FOR_HEADER, peer)
  else headers.append(FORWARDED_FOR_HEADER, peer)
  return new Request(request, { headers })
}
