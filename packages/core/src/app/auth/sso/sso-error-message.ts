import type { IntlShape, MessageDescriptor } from 'react-intl'

import { SsoSignInError } from '#auth-actions'

import { messages } from './sso.lang.js'

const BY_CODE: Record<string, MessageDescriptor> = {
  [SsoSignInError.ProviderDisabled]: messages.providerDisabled,
  [SsoSignInError.NoMatchingAccount]: messages.noMatchingAccount,
  [SsoSignInError.EmailDomainNotAllowed]: messages.emailDomainNotAllowed,
  [SsoSignInError.UserBanned]: messages.userBanned,
  [SsoSignInError.IdentityMismatch]: messages.identityMismatch,
  [SsoSignInError.EmailNotVerified]: messages.emailNotVerified,
  [SsoSignInError.PasswordSignInDisabled]: messages.passwordSignInDisabled,
}

/** Human-readable text for an `error` code an identity-provider redirect came back with. */
export function ssoErrorMessage(intl: IntlShape, code: string | null) {
  return intl.formatMessage((code && BY_CODE[code]) || messages.signInFailed)
}
