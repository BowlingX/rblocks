import { DPOP_AUTHORIZATION_SCHEME } from '@better-auth/core/oauth2'

import type { BackendCredential } from '#auth/backend-token.js'

/** A backend credential for `token` that signs no real proof. */
export function stubCredential(token: string): BackendCredential {
  return {
    token,
    headers: () => ({
      authorization: `${DPOP_AUTHORIZATION_SCHEME} ${token}`,
      dpop: 'stub-proof',
    }),
  }
}
