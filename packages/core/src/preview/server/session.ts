import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto'
import * as z from 'zod'

import {
  PreviewAccessError,
  previewContextSchema,
  type PreviewSession,
} from '../index.js'

const sessionSchema = z.object({
  accessToken: z.string().min(1),
  identity: z.object({
    kind: z.literal('editor'),
    subject: z.string().min(1),
    site: z.url(),
    expiresAt: z.number().int().positive(),
  }),
  context: previewContextSchema,
})

/** Authenticated encryption binds a cookie to its app and keeps the bearer out of client code. */
export function createPreviewSessionCodec(secret: string, app: string) {
  if (secret.length < 32)
    throw new Error('Preview secret must contain at least 32 characters.')
  const key = createHash('sha256').update(secret).digest()
  const aad = Buffer.from(`rblocks-preview:v1:${app}`)
  return {
    seal(session: PreviewSession) {
      const nonce = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, nonce)
      cipher.setAAD(aad)
      const encrypted = Buffer.concat([
        cipher.update(JSON.stringify(sessionSchema.parse(session))),
        cipher.final(),
      ])
      const cookie = Buffer.concat([
        nonce,
        cipher.getAuthTag(),
        encrypted,
      ]).toString('base64url')
      if (cookie.length > 3800)
        throw new TypeError('Preview settings exceed the cookie size limit.')
      return cookie
    },
    open(cookie: string): PreviewSession {
      try {
        if (cookie.length > 3800) throw new PreviewAccessError()
        const value = Buffer.from(cookie, 'base64url')
        const decipher = createDecipheriv(
          'aes-256-gcm',
          key,
          value.subarray(0, 12),
        )
        decipher.setAAD(aad)
        decipher.setAuthTag(value.subarray(12, 28))
        const plain = Buffer.concat([
          decipher.update(value.subarray(28)),
          decipher.final(),
        ])
        const session = sessionSchema.parse(JSON.parse(plain.toString()))
        if (session.identity.expiresAt <= Date.now() / 1000)
          throw new PreviewAccessError()
        return session
      } catch {
        throw new PreviewAccessError()
      }
    },
  }
}
