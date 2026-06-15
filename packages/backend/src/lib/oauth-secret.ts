import { base64Url } from '@better-auth/utils/base64'
import { createHash } from '@better-auth/utils/hash'

export async function hashClientSecret(secret: string): Promise<string> {
  const digest = await createHash('SHA-256').digest(
    new TextEncoder().encode(secret),
  )
  return base64Url.encode(new Uint8Array(digest), { padding: false })
}
