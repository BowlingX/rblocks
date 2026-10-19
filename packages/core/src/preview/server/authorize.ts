import { errors, jwtVerify, type JWTVerifyGetKey } from 'jose'
import * as z from 'zod'

import {
  previewAudience,
  previewPreferencesSchema,
  PREVIEW_TOKEN_TYPE,
  type PreviewAuthorizer,
} from '#preview'

import { PreviewAccessError } from './access-error.js'

const claimsSchema = z.object({
  sub: z.string().min(1),
  exp: z.number().int().positive(),
  preferences: previewPreferencesSchema.optional(),
})

const TOKEN_VERDICTS = [
  errors.JWTClaimValidationFailed,
  errors.JWTExpired,
  errors.JWSSignatureVerificationFailed,
  errors.JWSInvalid,
  errors.JWTInvalid,
  errors.JWKSNoMatchingKey,
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
]

const refuseVerdicts = (error: unknown) => {
  throw TOKEN_VERDICTS.some((verdict) => error instanceof verdict)
    ? new PreviewAccessError()
    : error
}

/** Verifies the signed preview token locally; the backend already checked the editor's session and permissions when minting it. */
export function createPreviewAuthorizer({
  jwks,
  issuer,
  siteUrl,
}: {
  /** The auth server's key set, e.g. a `createRemoteJWKSet` shared with other verifiers. */
  jwks: JWTVerifyGetKey
  issuer: string
  siteUrl: string
}): PreviewAuthorizer {
  const audience = previewAudience(siteUrl)
  return async (accessToken) => {
    const { payload } = await jwtVerify(accessToken, jwks, {
      issuer,
      audience,
      typ: PREVIEW_TOKEN_TYPE,
    }).catch(refuseVerdicts)
    const claims = claimsSchema.safeParse(payload)
    if (!claims.success) throw new PreviewAccessError()
    return {
      subject: claims.data.sub,
      expiresAt: claims.data.exp,
      preferences: claims.data.preferences,
    }
  }
}
