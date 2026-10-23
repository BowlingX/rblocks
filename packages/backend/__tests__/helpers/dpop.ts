import { deriveDpopAth, deriveDpopJkt } from '@better-auth/core/oauth2'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'

import { getTestApp } from './utils.js'

export async function dpopKey() {
  const { publicKey, privateKey } = await generateKeyPair('ES256')
  const jwk = await exportJWK(publicKey)
  return { privateKey, jwk, jkt: await deriveDpopJkt(jwk) }
}

export type DpopKey = Awaited<ReturnType<typeof dpopKey>>

export async function dpopProof(
  key: DpopKey,
  claims: { htm: string; htu: string; accessToken?: string },
) {
  return new SignJWT({
    htm: claims.htm,
    htu: claims.htu,
    jti: crypto.randomUUID(),
    ...(claims.accessToken
      ? { ath: await deriveDpopAth(claims.accessToken) }
      : {}),
  })
    .setProtectedHeader({ alg: 'ES256', typ: 'dpop+jwt', jwk: key.jwk })
    .setIssuedAt()
    .sign(key.privateKey)
}

/** A proof for the token endpoint, as the authorization server names it in its metadata. */
export async function tokenRequestProof(key: DpopKey) {
  const response = await getTestApp().request(
    '/.well-known/oauth-authorization-server/api/auth',
  )
  const metadata = (await response.json()) as { token_endpoint: string }
  return dpopProof(key, { htm: 'POST', htu: metadata.token_endpoint })
}

export async function dpopHeaders(
  key: DpopKey,
  accessToken: string,
  target: { htm: string; htu: string },
) {
  return {
    authorization: `DPoP ${accessToken}`,
    dpop: await dpopProof(key, { ...target, accessToken }),
  }
}
