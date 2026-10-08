import type { IntlShape } from 'react-intl'

import { messageFor } from '#utils/message-for.js'

import { scopeMessages } from './authorize-app-screen.lang.js'

export function scopeLabel(intl: IntlShape, scope: string) {
  const message = messageFor(scopeMessages, scope)
  return message ? intl.formatMessage(message) : scope
}
