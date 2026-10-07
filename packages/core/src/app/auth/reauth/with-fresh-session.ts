import { authErrorCode } from '../auth-error-messages.js'
import { requestReauth } from './reauth-store.js'

export const SESSION_NOT_FRESH = 'SESSION_NOT_FRESH'

type MaybeErrorResult = { error?: unknown } | undefined | null

/** Whether a better-auth result failed only because the session is too old for the call. */
export function isSessionNotFresh(result: MaybeErrorResult) {
  return authErrorCode(result) === SESSION_NOT_FRESH
}

export async function withFreshSession<T extends MaybeErrorResult>(
  action: () => Promise<T>,
) {
  const result = await action()
  if (!isSessionNotFresh(result)) return result
  const confirmed = await requestReauth()
  if (!confirmed) return result
  return action()
}
