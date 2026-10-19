import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto'

import { previewSessionSchema, type PreviewSession } from '#preview'

const TAG = { authTagLength: 16 }

/** Authenticated encryption binds a cookie to its app and keeps the editor identity private. */
export function createPreviewSessionCodec(secret: string, app: string) {
  if (secret.length < 32)
    throw new Error('Preview secret must contain at least 32 characters.')
  const key = createHash('sha256').update(secret).digest()
  const aad = Buffer.from(`rblocks-preview:v1:${app}`)
  return {
    seal(session: PreviewSession) {
      const nonce = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, nonce, TAG)
      cipher.setAAD(aad)
      const encrypted = Buffer.concat([
        cipher.update(JSON.stringify(previewSessionSchema.parse(session))),
        cipher.final(),
      ])
      const cookie = Buffer.concat([
        nonce,
        cipher.getAuthTag(),
        encrypted,
      ]).toString('base64url')
      if (cookie.length > 3800)
        throw new Error('Preview session exceeds the cookie size limit.')
      return cookie
    },
    /** Null when the cookie is invalid, belongs to another app or has expired. */
    open(cookie: string) {
      if (cookie.length > 3800) return null
      try {
        const value = Buffer.from(cookie, 'base64url')
        const decipher = createDecipheriv(
          'aes-256-gcm',
          key,
          value.subarray(0, 12),
          TAG,
        )
        decipher.setAAD(aad)
        decipher.setAuthTag(value.subarray(12, 28))
        const plain = Buffer.concat([
          decipher.update(value.subarray(28)),
          decipher.final(),
        ])
        const session = previewSessionSchema.parse(JSON.parse(plain.toString()))
        return session.expiresAt > Date.now() / 1000 ? session : null
      } catch {
        return null
      }
    },
  }
}
