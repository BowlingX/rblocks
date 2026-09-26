import type { IntlShape } from 'react-intl'

import { messages } from './user-badge.lang.js'

export function machineClientName(intl: IntlShape, name: string) {
  return intl.formatMessage(messages.machineName, { name })
}
