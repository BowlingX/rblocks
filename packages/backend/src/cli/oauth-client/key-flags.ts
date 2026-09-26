import { exclusiveFlagsError, messageOf, usageError } from '@rblocks/cli-kit'
import { readFileSync } from 'node:fs'

export const KEY_FLAG_OPTIONS = {
  'jwks-file': { type: 'string' },
  'jwks-uri': { type: 'string' },
} as const

function readJwksFile(path: string | undefined) {
  if (path === undefined) return
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as unknown
  } catch (error) {
    throw usageError(new Error(`--jwks-file: ${messageOf(error)}`))
  }
}

/** Only the flags are checked here; key rules apply when the client is written. */
export function readKeyFlags(values: {
  'jwks-file'?: string
  'jwks-uri'?: string
}) {
  const file = values['jwks-file']
  const jwksUri = values['jwks-uri']
  if (file !== undefined && jwksUri !== undefined) {
    throw exclusiveFlagsError(['--jwks-file', '--jwks-uri'])
  }
  return { jwks: readJwksFile(file), jwksUri }
}
