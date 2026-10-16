import { randomBytes } from 'node:crypto'

/** Lowercase hex, so a generated id also fits `CLIENT_ID_PATTERN`. */
export function generateClientId() {
  return randomBytes(16).toString('hex')
}

export function generateClientSecret() {
  return randomBytes(32).toString('base64url')
}
