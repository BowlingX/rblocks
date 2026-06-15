/**
 * Server-safe contract between the backend's better-auth email links and the
 * frontend redirect gate. The backend stamps `AUTH_ACTION_PARAM` into each
 * link's callbackURL; the gate consumes it from the real query string.
 */
export const AUTH_ACTION_PARAM = 'auth-action'
export const EMAIL_CHANGE_CONFIRMED = 'email-change-confirmed'
export const EMAIL_CHANGE_COMPLETED = 'email-change-completed'
export const PASSWORD_RESET = 'password-reset'

export const EMAIL_CHANGED_PATH = '/auth/email-changed'
export const RESET_PASSWORD_PATH = '/auth/reset-password'

export const UNAUTHENTICATED_CODE = 'UNAUTHENTICATED'
export const UNAUTHENTICATED_MESSAGE = 'Authentication required'

export const FORBIDDEN_CODE = 'FORBIDDEN'
export const FORBIDDEN_MESSAGE = "You don't have permission to do that."
