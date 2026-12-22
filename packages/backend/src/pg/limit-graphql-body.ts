import type { MiddlewareHandler } from 'hono'
import type { Pool } from 'pg'

import { bodyLimit } from 'hono/body-limit'

import { config } from '#config.js'
import { limitBody } from '#lib/body-limit.js'
import {
  type CredentialAuth,
  requestPgSettings,
  shareRequestPgSettings,
} from '#pg/pg-settings.js'

/** Large requests, such as collection imports, need a credential; anyone else gets the common limit. */
export function limitGraphqlBody(
  authInstance: CredentialAuth,
  pool: Pool,
): MiddlewareHandler {
  const limitAuthenticated = bodyLimit({
    maxSize: config.GRAPHQL_MAX_BODY_BYTES,
  })
  return async (c, next) => {
    const request = c.req.raw
    const settings = await requestPgSettings(request, authInstance, pool).catch(
      () => null,
    )
    const limit = settings ? limitAuthenticated : limitBody
    return limit(c, () => {
      shareRequestPgSettings(request, c.req.raw)
      return next()
    })
  }
}
