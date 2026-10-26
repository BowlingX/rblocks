import 'server-only'
import { processShared } from '@rblocks/core/internal/utils/process-shared.js'
import { createRemoteJWKSet } from 'jose'

/** One remote key set per auth server and process; the editor session and preview verifiers share its key cache. */
export function authKeys(authUrl: string) {
  return processShared('auth-keys', authUrl, () =>
    createRemoteJWKSet(new URL(`${authUrl.replace(/\/+$/u, '')}/jwks`)),
  )
}
