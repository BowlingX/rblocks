import { verifyJwsAccessToken } from 'better-auth/oauth2'

import type { auth } from '../lib/auth.js'
import type { AppPgSettings } from './types.js'

import { config } from '../config.js'
import { SESSION_TOKEN_COOKIE } from '../lib/auth.js'
import { UnauthenticatedError } from '../lib/graphql-errors.js'
import { DEFAULT_ROLE, permissionsFromScope } from '../lib/permissions.js'

export const INVALID_BEARER_MESSAGE = 'Invalid or expired access token'

export type BasePgSettings = AppPgSettings | null | undefined

type AuthApi = (typeof auth)['api']

function extractBearerToken(headers: Headers): string | null {
  const value = headers.get('authorization')
  if (!value) return null
  const match = /^Bearer\s+(.+)$/iu.exec(value)
  return match?.[1] ?? null
}

async function tryVerifyServiceToken(
  token: string,
  authInstance: { api: Pick<AuthApi, 'getJwks'> },
) {
  try {
    return await verifyJwsAccessToken(token, {
      jwksFetch: async () => {
        return await authInstance.api.getJwks({})
      },
      verifyOptions: {
        issuer: config.AUTH_ISSUER,
        audience: config.AUTH_AUDIENCE,
      },
    })
  } catch {
    return null
  }
}

export async function sessionPgSettings(
  headers: Headers,
  authInstance: { api: Pick<AuthApi, 'getSession'> },
  base?: BasePgSettings,
): Promise<AppPgSettings | null> {
  const session = await authInstance.api.getSession({ headers })
  if (!session) return null
  return {
    ...base,
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': session.user.id,
    'jwt.claims.email': session.user.email,
    'jwt.claims.name': session.user.name,
    'jwt.claims.role': session.user.role ?? DEFAULT_ROLE,
    'jwt.claims.permissions': session.permissions.join(' '),
  }
}

export async function bearerPgSettings(
  headers: Headers,
  authInstance: { api: Pick<AuthApi, 'getJwks'> },
  base?: BasePgSettings,
): Promise<AppPgSettings | null> {
  const bearer = extractBearerToken(headers)
  if (!bearer) return null
  const claims = await tryVerifyServiceToken(bearer, authInstance)
  // client_credentials JWTs identify the machine via `azp` (authorized party);
  // authorization_code-on-behalf-of-user tokens use `sub`. We accept whichever
  // is present so both flows light up `is_authenticated()` downstream.
  const principal = claims?.['azp'] ?? claims?.sub
  // Fail closed: a presented-but-unverifiable bearer must not fall through to
  // anon (unlike the no-bearer case above), which would hide the auth failure.
  if (typeof principal !== 'string' || !principal) {
    throw new UnauthenticatedError(INVALID_BEARER_MESSAGE)
  }
  const scope = typeof claims?.['scope'] === 'string' ? claims['scope'] : ''
  return {
    ...base,
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': principal,
    'jwt.claims.role': 'service',
    'jwt.claims.permissions': permissionsFromScope(scope).join(' '),
  }
}

export function anonPgSettings(base?: BasePgSettings): AppPgSettings {
  return { ...base, role: config.DB_ROLE_ANON }
}

// The app role without user claims — anon lacks `app_private` schema usage.
export function servicePgSettings(base?: BasePgSettings): AppPgSettings {
  return { ...base, role: config.DB_ROLE_USER }
}

const SESSION_COOKIE_RE = new RegExp(
  `(?:^|;\\s*)(?:__Secure-)?${SESSION_TOKEN_COOKIE.replaceAll('.', String.raw`\.`)}=`,
  'u',
)

export function hasSessionCookie(headers: Headers): boolean {
  const cookie = headers.get('cookie')
  return cookie !== null && SESSION_COOKIE_RE.test(cookie)
}
