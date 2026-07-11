export {
  EMAIL_CHANGE_COMPLETED,
  EMAIL_CHANGE_CONFIRMED,
  PASSWORD_RESET,
} from '@rblocks/core/auth-actions'

import { AUTH_ACTION_PARAM } from '@rblocks/core/auth-actions'

const CALLBACK_URL_PARAM = 'callbackURL'

export function withAuthAction(url: string, action: string) {
  const link = URL.parse(url)
  if (!link) return url
  const callbackURL = link.searchParams.get(CALLBACK_URL_PARAM)
  if (!callbackURL) return url
  const target = URL.parse(callbackURL, link.origin)
  if (!target) return url
  target.searchParams.set(AUTH_ACTION_PARAM, action)
  link.searchParams.set(CALLBACK_URL_PARAM, target.toString())
  return link.toString()
}
