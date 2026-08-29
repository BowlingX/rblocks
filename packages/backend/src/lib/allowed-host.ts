import { isLoopbackHost } from '@better-auth/core/utils/host'
import {
  getHostFromSource,
  getProtocolFromSource,
  matchesHostPattern,
} from 'better-auth'

import { config } from '../config.js'

export interface ResolveAllowedOriginOptions {
  allowedHosts?: readonly string[]
  trustedProxyHeaders?: boolean
}

function requestSource(headers: Headers, requestUrl: string | undefined) {
  if (!requestUrl) return headers
  try {
    return new Request(requestUrl, { headers })
  } catch {
    return headers
  }
}

function originProtocol(
  source: Request | Headers,
  host: string,
  requestUrl: string | undefined,
  trustedProxyHeaders: boolean,
) {
  const protocol = getProtocolFromSource(source, undefined, trustedProxyHeaders)
  if (requestUrl) return protocol
  // Nothing named a scheme, and a loopback origin is not served over TLS here.
  return isLoopbackHost(host) ? 'http' : protocol
}

export function resolveAllowedOrigin(
  headers: Headers,
  requestUrl?: string,
  options: ResolveAllowedOriginOptions = {},
) {
  const {
    allowedHosts = config.ALLOWED_HOSTS,
    trustedProxyHeaders = config.TRUSTED_PROXY_HEADERS,
  } = options
  const source = requestSource(headers, requestUrl)
  const host = getHostFromSource(source, trustedProxyHeaders)
  if (!host) return null
  if (!allowedHosts.some((pattern) => matchesHostPattern(host, pattern))) {
    return null
  }
  return `${originProtocol(source, host, requestUrl, trustedProxyHeaders)}://${host}`
}
