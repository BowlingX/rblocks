/**
 * User-aborted WebAuthn ceremonies: a real Esc/cancel surfaces as a
 * `NotAllowedError` wrapped with `ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY`, and
 * `ERROR_CEREMONY_ABORTED` fires when a newer ceremony aborts the current one
 * (e.g. the trigger is clicked twice). better-auth's `AUTH_CANCELLED` covers
 * any other exception, so it counts as a failure.
 */
export const PASSKEY_CANCEL_CODES = new Set([
  'ERROR_CEREMONY_ABORTED',
  'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY',
])

export function isPasskeyCancelled(code: string | undefined) {
  return Boolean(code && PASSKEY_CANCEL_CODES.has(code))
}
