/**
 * User-aborted WebAuthn ceremonies: `AUTH_CANCELLED` is better-auth's
 * fallback for non-WebAuthn exceptions, a real Esc/cancel surfaces as a
 * `NotAllowedError` wrapped with `ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY`, and
 * `ERROR_CEREMONY_ABORTED` fires when a newer ceremony aborts the current one
 * (e.g. the trigger is clicked twice).
 */
export const PASSKEY_CANCEL_CODES = new Set([
  'AUTH_CANCELLED',
  'ERROR_CEREMONY_ABORTED',
  'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY',
])

export function isPasskeyCancelled(code: string | undefined) {
  return Boolean(code && PASSKEY_CANCEL_CODES.has(code))
}
