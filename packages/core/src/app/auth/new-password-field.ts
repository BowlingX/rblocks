import { type IntlShape } from 'react-intl'

import { field } from '#schema'

import { messages } from './new-password-field.lang.js'

export function newPasswordField(intl: IntlShape) {
  return field
    .password({
      label: intl.formatMessage(messages.newPasswordLabel),
      description: intl.formatMessage(messages.newPasswordDescription),
      autocomplete: 'new-password',
    })
    .min(8, { message: intl.formatMessage(messages.newPasswordTooShort) })
}
