import { constantTimeEqual } from '@rblocks/core/cms/cache-invalidation/constant-time-equal.js'
import { createHmac, randomBytes } from 'node:crypto'

const NONCE_TTL_MS = 15 * 60_000

function sign(secret: string, payload: string) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

/** `base64url(json).signature`; only a server holding the secret can produce one. */
export function mintPreviewNonce(secret: string, now = Date.now()) {
  const payload = Buffer.from(
    JSON.stringify({
      exp: now + NONCE_TTL_MS,
      rnd: randomBytes(12).toString('base64url'),
    }),
  ).toString('base64url')
  return `${payload}.${sign(secret, payload)}`
}

function expiryOf(payload: string) {
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
      exp?: unknown
    }
    return typeof parsed.exp === 'number' ? parsed.exp : null
  } catch {
    return null
  }
}

export function verifyPreviewNonce(
  secret: string,
  nonce: string,
  now = Date.now(),
) {
  const [payload, signature] = nonce.split('.')
  if (!payload || !signature) return false
  if (!constantTimeEqual(signature, sign(secret, payload))) return false
  const exp = expiryOf(payload)
  return exp !== null && exp > now
}
