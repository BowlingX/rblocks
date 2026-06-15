export {
  EMAIL_CHANGE_COMPLETED,
  EMAIL_CHANGE_CONFIRMED,
  PASSWORD_RESET,
} from '@rblocks/core/auth-actions'

import { AUTH_ACTION_PARAM } from '@rblocks/core/auth-actions'

/**
 * Stamps the auth-action stage into the `callbackURL` of a better-auth email
 * link so the frontend redirect gate can tell which mail the user clicked.
 * Relative callback URLs (better-auth defaults to `/`) are resolved against
 * the link's own origin.
 */
export function withAuthAction(url: string, action: string) {
  try {
    const link = new URL(url)
    const callbackURL = link.searchParams.get('callbackURL')
    if (!callbackURL) return url
    const target = new URL(callbackURL, link.origin)
    target.searchParams.set(AUTH_ACTION_PARAM, action)
    link.searchParams.set('callbackURL', target.toString())
    return link.toString()
  } catch {
    return url
  }
}
