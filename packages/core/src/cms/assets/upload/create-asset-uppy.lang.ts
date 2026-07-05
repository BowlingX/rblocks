import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  fileTooLarge: {
    defaultMessage: '{name} exceeds the maximum size of {max}.',
  },
  duplicateFile: {
    defaultMessage: '{fileName} was already added.',
  },
})
