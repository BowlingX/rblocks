import type { DpopBindingErrorCode } from '@better-auth/core/oauth2'
import type { INSUFFICIENT_USER_AUTHENTICATION } from '@rblocks/core/auth-actions'

import { UnauthenticatedError } from '#lib/graphql-errors.js'

type AccessTokenErrorCode =
  | DpopBindingErrorCode
  | typeof INSUFFICIENT_USER_AUTHENTICATION

/**
 * A refused access token; `oauthError` is the error its challenge names (RFC 6750,
 * RFC 9449), or RFC 9470's `insufficient_user_authentication` for a valid token whose
 * account must enrol a second factor first.
 */
export class AccessTokenError extends UnauthenticatedError {
  constructor(
    message: string,
    readonly oauthError: AccessTokenErrorCode = 'invalid_token',
  ) {
    super(message)
    this.name = 'AccessTokenError'
  }
}
