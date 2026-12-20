import { randomBytes, randomInt } from 'node:crypto'

const ALPHANUMERIC =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

function token(bytes = 32) {
  return randomBytes(bytes).toString('base64url')
}

function hexKey(bytes = 32) {
  return randomBytes(bytes).toString('hex')
}

function alphanumeric(length = 24) {
  return Array.from({ length }, () =>
    ALPHANUMERIC.charAt(randomInt(ALPHANUMERIC.length)),
  ).join('')
}

export const SECRET_KINDS = ['token', 'hex', 'alphanumeric'] as const

export type SecretKind = (typeof SECRET_KINDS)[number]

const GENERATORS: Record<SecretKind, () => string> = {
  token,
  hex: hexKey,
  alphanumeric,
}

export function generateSecret(kind: SecretKind) {
  return GENERATORS[kind]()
}

export function generateSecrets(): Record<string, string> {
  return {
    BLOCKS_MCP_APP_SECRET: token(),
    BLOCKS_REVALIDATE_SECRET: token(),
    BLOCKS_PREVIEW_SECRET: token(),
    BETTER_AUTH_SECRET: token(),
    POSTGRES_PASSWORD: alphanumeric(),
    DB_OWNER_PASSWORD: alphanumeric(),
    DB_CLIENT_PASSWORD: alphanumeric(),
    S3_ACCESS_KEY_ID: alphanumeric(20),
    S3_SECRET_ACCESS_KEY: alphanumeric(40),
    IMGPROXY_KEY: hexKey(),
    IMGPROXY_SALT: hexKey(),
  }
}

export const namesAdmin = ({ template }: { template: string }) =>
  template.includes('{{ADMIN_EMAIL}}')
