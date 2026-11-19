/**
 * Server-safe contract between the backend's better-auth email links and the
 * frontend redirect gate. The backend stamps `AUTH_ACTION_PARAM` into each
 * link's callbackURL; the gate consumes it from the real query string.
 */
export const AUTH_ACTION_PARAM = 'auth-action'
export const EMAIL_CHANGE_CONFIRMED = 'email-change-confirmed'
export const EMAIL_CHANGE_COMPLETED = 'email-change-completed'
export const PASSWORD_RESET = 'password-reset'
export const INVITE = 'invite'
export const SSO_ERROR = 'sso-error'
export const SSO_LINKED = 'sso-linked'
export const SSO_REAUTHENTICATED = 'sso-reauthenticated'

/** `error` codes an identity-provider sign-in can come back with, beyond better-auth's own. */
export const SsoSignInError = {
  ProviderDisabled: 'PROVIDER_DISABLED',
  NoMatchingAccount: 'NO_MATCHING_ACCOUNT',
  EmailDomainNotAllowed: 'EMAIL_DOMAIN_NOT_ALLOWED',
  UserBanned: 'USER_BANNED',
  IdentityMismatch: 'SSO_IDENTITY_MISMATCH',
  EmailNotVerified: 'EMAIL_NOT_VERIFIED',
  PasswordSignInDisabled: 'PASSWORD_SIGN_IN_DISABLED',
} as const

/** Backend path profile pictures are served under, followed by the picture id. */
export const AVATAR_ROUTE = '/api/avatars'

/** Longest display name `/update-user` accepts, after trimming. */
export const MAX_DISPLAY_NAME_LENGTH = 100

/** `code`s `/update-user` answers with when it refuses a profile change. */
export const ProfileUpdateError = {
  NameLength: 'NAME_LENGTH',
  ImageReadOnly: 'IMAGE_READ_ONLY',
} as const

export const EMAIL_CHANGED_PATH = '/auth/email-changed'
export const RESET_PASSWORD_PATH = '/auth/reset-password'
export const OAUTH_AUTHORIZE_PATH = '/auth/authorize'

/**
 * Real path segment under the editor, not one of the hash routes above: the
 * re-authentication popup lands on its own route so the host answers it
 * without booting the editor.
 */
export const REAUTH_CALLBACK_SEGMENT = 'reauth'

// Their presence in the real query string is what the redirect gate keys on.
export const OAUTH_SIGNATURE_PARAM = 'sig'
export const OAUTH_CLIENT_ID_PARAM = 'client_id'

export const OAUTH_CLIENT_SCOPES_PATH = '/client-scopes'

export const TOKEN_EXCHANGE_GRANT =
  'urn:ietf:params:oauth:grant-type:token-exchange'
export const ACCESS_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:access_token'
export const INSUFFICIENT_USER_AUTHENTICATION =
  'insufficient_user_authentication'

export {
  ALL_OAUTH_SCOPES,
  APP_CLIENT_SCOPES,
  DELEGABLE_SCOPES,
  IDENTITY_SCOPES,
  type IdentityScope,
  MACHINE_CLIENT_SCOPES,
  NATIVE_APP_SCOPES,
  type OAuthScope,
  OFFLINE_ACCESS_SCOPE,
  PERMISSION_BY_SCOPE,
  SCOPE_BY_PERMISSION,
  permissionForScope,
  permissionsForScopeString,
  scopeForPermission,
  scopesForPermissions,
  USER_PERMISSIONS,
} from './scopes.js'

export { ROLE_NAMES, type RoleName } from './roles.js'

export {
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_CLIENT_PATH,
  NATIVE_APP_REDIRECT_URI,
  NATIVE_HANDOFF_CODE_HEADER,
  NATIVE_HANDOFF_MINT_PATH,
  NATIVE_HANDOFF_REDEEM_PATH,
} from './native-app.js'

export { widenedAuthorizeQuery } from './authorize-query.js'

export { authChallenge } from './challenge.js'

export {
  type ApplicationType,
  RedirectUriError,
  validateRedirectUri,
  validateRedirectUriShape,
  validateRedirectUris,
} from './redirect-uris.js'

export const UNAUTHENTICATED_CODE = 'UNAUTHENTICATED'
export const UNAUTHENTICATED_MESSAGE = 'Authentication required'

export const FORBIDDEN_CODE = 'FORBIDDEN'
export const FORBIDDEN_MESSAGE = "You don't have permission to do that."
