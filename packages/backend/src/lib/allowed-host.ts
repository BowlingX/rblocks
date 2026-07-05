import { config } from '../config.js'

const HOST_BLOCKLIST = [
  /\.\./u,
  /\s/u,
  /^[.]/u,
  /[<>'"]/u,
  /javascript:/iu,
  /file:/iu,
  /data:/iu,
]

const HOSTNAME_RE =
  /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*(:[0-9]{1,5})?$/u
const IPV4_RE = /^(\d{1,3}\.){3}\d{1,3}(:[0-9]{1,5})?$/u
const IPV6_RE = /^\[[0-9a-fA-F:]+\](:[0-9]{1,5})?$/u
const LOCALHOST_RE = /^localhost(:[0-9]{1,5})?$/iu

function isValidHost(host: string | null | undefined): host is string {
  if (!host || host.trim() === '') return false
  if (HOST_BLOCKLIST.some((pattern) => pattern.test(host))) return false
  return (
    HOSTNAME_RE.test(host) ||
    IPV4_RE.test(host) ||
    IPV6_RE.test(host) ||
    LOCALHOST_RE.test(host)
  )
}

function normalizeHost(value: string): string {
  return (value.replace(/^https?:\/\//u, '').split('/')[0] ?? '').toLowerCase()
}

function escapeRegExpChar(char: string): string {
  return /[.^$+(){}|[\]\\]/u.test(char) ? `\\${char}` : char
}

function wildcardToRegExp(pattern: string): RegExp {
  let source = ''
  for (const char of pattern) {
    if (char === '?') source += '[^/\\\\]'
    else if (char === '*') source += '[^/\\\\]*?'
    else source += escapeRegExpChar(char)
  }
  return new RegExp(`^${source}$`, 'u')
}

export function matchesHostPattern(host: string, pattern: string): boolean {
  if (!host || !pattern) return false
  const normalizedHost = normalizeHost(host)
  const normalizedPattern = normalizeHost(pattern)
  if (normalizedPattern.includes('*') || normalizedPattern.includes('?')) {
    return wildcardToRegExp(normalizedPattern).test(normalizedHost)
  }
  return normalizedHost === normalizedPattern
}

function hostFromUrl(requestUrl: string | undefined): string | null {
  if (!requestUrl) return null
  try {
    return new URL(requestUrl).host || null
  } catch {
    return null
  }
}

function getHost(
  headers: Headers,
  requestUrl: string | undefined,
): string | null {
  const forwardedHost = headers.get('x-forwarded-host')
  if (isValidHost(forwardedHost)) return forwardedHost
  const host = headers.get('host')
  if (isValidHost(host)) return host
  return hostFromUrl(requestUrl)
}

function isLoopbackHost(host: string): boolean {
  const name = (host.split(':')[0] ?? '').toLowerCase()
  return name === 'localhost' || name === '127.0.0.1' || name === '::1'
}

function schemeFromUrl(requestUrl: string): string | null {
  try {
    const protocol = new URL(requestUrl).protocol
    return protocol === 'http:' || protocol === 'https:'
      ? protocol.slice(0, -1)
      : null
  } catch {
    return null
  }
}

function getProtocol(
  headers: Headers,
  requestUrl: string | undefined,
  host: string,
): string {
  const forwardedProto = headers.get('x-forwarded-proto')
  if (forwardedProto === 'http' || forwardedProto === 'https') {
    return forwardedProto
  }
  const scheme = requestUrl ? schemeFromUrl(requestUrl) : null
  if (scheme) return scheme
  return isLoopbackHost(host) ? 'http' : 'https'
}

export function resolveAllowedOrigin(
  headers: Headers,
  requestUrl?: string,
  allowedHosts: readonly string[] = config.ALLOWED_HOSTS,
): string | null {
  const host = getHost(headers, requestUrl)
  if (!host) return null
  if (!allowedHosts.some((pattern) => matchesHostPattern(host, pattern))) {
    return null
  }
  return `${getProtocol(headers, requestUrl, host)}://${host}`
}
