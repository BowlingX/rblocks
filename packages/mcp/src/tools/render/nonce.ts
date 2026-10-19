import { constantTimeEqual } from '@rblocks/core/internal/cms/cache-invalidation/constant-time-equal.js'
import { createHmac, randomBytes } from 'node:crypto'

import { MCP_APP_VERIFY_PATH } from './app-options.js'

export const NONCE_TTL_MS = 60_000

/** The verify URL the nonce is minted for; the same secret on another deployment cannot reuse it. */
export function previewNonceAudience(
  appOrigin: string,
  verifyPath = MCP_APP_VERIFY_PATH,
) {
  return `${appOrigin}${verifyPath}`
}

function sign(secret: string, payload: string) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

/** `base64url(json).signature`; only a server holding the secret can produce one. */
export function mintPreviewNonce(
  secret: string,
  audience: string,
  now = Date.now(),
) {
  const payload = Buffer.from(
    JSON.stringify({
      aud: audience,
      exp: now + NONCE_TTL_MS,
      rnd: randomBytes(12).toString('base64url'),
    }),
  ).toString('base64url')
  return `${payload}.${sign(secret, payload)}`
}

function claimsOf(payload: string) {
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
      aud?: unknown
      exp?: unknown
    }
    return typeof parsed.exp === 'number' && typeof parsed.aud === 'string'
      ? { aud: parsed.aud, exp: parsed.exp }
      : null
  } catch {
    return null
  }
}

export function verifyPreviewNonce(
  secret: string,
  audience: string,
  nonce: string,
  now = Date.now(),
) {
  const [payload, signature, ...rest] = nonce.split('.')
  if (!payload || !signature || rest.length > 0) return false
  if (!constantTimeEqual(signature, sign(secret, payload))) return false
  const claims = claimsOf(payload)
  return claims !== null && claims.aud === audience && claims.exp > now
}
