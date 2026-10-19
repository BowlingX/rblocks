import 'server-only'
import { jwtVerify } from 'jose'

import type { Env } from '#env.js'

import { authKeys } from '#auth-keys.js'

/** Accepts requests whose bearer token is a better-auth session JWT; OAuth access tokens carry `azp` and are refused. */
export function createEditorSessionCheck(env: Env) {
  const jwks = authKeys(env.BLOCKS_AUTH_URL)
  return async (request: Request) => {
    const header = request.headers.get('authorization') ?? ''
    try {
      const { payload } = await jwtVerify(
        header.replace(/^Bearer /iu, ''),
        jwks,
        { issuer: env.BLOCKS_AUTH_ISSUER, audience: env.BLOCKS_BASE_URL },
      )
      return payload['azp'] === undefined
    } catch {
      return false
    }
  }
}
