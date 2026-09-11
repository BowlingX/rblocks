import { AUTH_ACTION_PARAM } from '#auth-actions'

/** Rewrites `url` to carry `action`, clearing any stale action or error params. */
export function withAction(url: string, action: string | undefined) {
  const target = new URL(url)
  target.searchParams.delete(AUTH_ACTION_PARAM)
  target.searchParams.delete('error')
  target.searchParams.delete('error_description')
  if (action) target.searchParams.set(AUTH_ACTION_PARAM, action)
  return target.toString()
}
