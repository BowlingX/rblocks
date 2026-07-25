import { requestReauth } from './reauth-store.js'

export const SESSION_NOT_FRESH = 'SESSION_NOT_FRESH'

type MaybeErrorResult = { error?: unknown } | undefined | null

export async function withFreshSession<T extends MaybeErrorResult>(
  action: () => Promise<T>,
): Promise<T> {
  const result = await action()
  // better-auth types its fetch errors without `code`, but the server always sends one
  const code = (result?.error as { code?: string } | undefined)?.code
  if (code !== SESSION_NOT_FRESH) return result
  const confirmed = await requestReauth()
  if (!confirmed) return result
  return action()
}
