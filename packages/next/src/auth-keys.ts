import 'server-only'
import { createRemoteJWKSet } from 'jose'

import { getOrCreate } from '#memo.js'

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>()

/** One remote key set per auth server; the editor session and preview verifiers share its key cache. */
export function authKeys(authUrl: string) {
  return getOrCreate(keySets, authUrl, () =>
    createRemoteJWKSet(new URL(`${authUrl.replace(/\/+$/u, '')}/jwks`)),
  )
}
