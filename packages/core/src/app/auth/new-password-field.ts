import { type IntlShape } from 'react-intl'

import type { CMSFieldMeta } from '#schema/types.js'

import { field } from '#schema'

import { messages } from './new-password-field.lang.js'

export function newPasswordField(
  intl: IntlShape,
  options: Pick<CMSFieldMeta, 'labelPosition'> = {},
) {
  return field
    .password({
      label: intl.formatMessage(messages.newPasswordLabel),
      description: intl.formatMessage(messages.newPasswordDescription),
      autocomplete: 'new-password',
      ...options,
    })
    .min(8, { message: intl.formatMessage(messages.newPasswordTooShort) })
}
