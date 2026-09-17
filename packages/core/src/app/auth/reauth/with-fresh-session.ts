import { authErrorCode } from '../auth-error-messages.js'
import { requestReauth } from './reauth-store.js'

export const SESSION_NOT_FRESH = 'SESSION_NOT_FRESH'

type MaybeErrorResult = { error?: unknown } | undefined | null

export async function withFreshSession<T extends MaybeErrorResult>(
  action: () => Promise<T>,
) {
  const result = await action()
  if (authErrorCode(result) !== SESSION_NOT_FRESH) return result
  const confirmed = await requestReauth()
  if (!confirmed) return result
  return action()
}
