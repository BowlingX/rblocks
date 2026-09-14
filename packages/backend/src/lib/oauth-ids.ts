import { randomBytes } from 'node:crypto'

export function generateClientId() {
  return randomBytes(16).toString('base64url')
}

export function generateClientSecret() {
  return randomBytes(32).toString('base64url')
}
