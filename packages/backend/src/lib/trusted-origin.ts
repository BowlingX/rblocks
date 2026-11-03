import type { MiddlewareHandler } from 'hono'

import { config } from '../config.js'

/**
 * CORS never guards a WebSocket handshake, so any page could otherwise ride the
 * session cookie. Browsers always send `Origin` there; Node clients send none.
 */
export const refuseUntrustedUpgrade: MiddlewareHandler = async (c, next) => {
  const origin = c.req.header('origin')
  if (
    c.req.header('upgrade')?.toLowerCase() === 'websocket' &&
    origin !== undefined &&
    !config.TRUSTED_ORIGINS.includes(origin)
  ) {
    return c.text('Forbidden', 403)
  }
  await next()
}

/** The origin of `url` when TRUSTED_ORIGINS lists it; null for any other or malformed URL. */
export function trustedOriginOf(url: string) {
  const origin = URL.parse(url)?.origin
  return origin !== undefined && config.TRUSTED_ORIGINS.includes(origin)
    ? origin
    : null
}
