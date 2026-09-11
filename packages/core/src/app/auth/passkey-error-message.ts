import type { MessageDescriptor, IntlShape } from 'react-intl'

import { defineMessages } from 'react-intl'

import { authMessageFor } from './auth-error-messages.js'
import { isPasskeyCancelled } from './passkey-errors.js'

const messages = defineMessages({
  timedOutOrCancelled: {
    defaultMessage: 'The request timed out or was cancelled. Please try again.',
  },
})

export interface PasskeyErrorMessage {
  message: string
  variant: 'warning' | 'destructive'
}

/** Turns a passkey error code into copy; `fallback` covers codes with no known message. */
export function passkeyErrorMessage(
  intl: IntlShape,
  code: string | undefined,
  fallback: MessageDescriptor,
): PasskeyErrorMessage {
  if (isPasskeyCancelled(code)) {
    return {
      message: intl.formatMessage(messages.timedOutOrCancelled),
      variant: 'warning',
    }
  }
  const shared = authMessageFor(code)
  if (shared) {
    return { message: intl.formatMessage(shared), variant: 'warning' }
  }
  return { message: intl.formatMessage(fallback), variant: 'destructive' }
}
