import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Confirm it’s you' },
  passwordTitle: { defaultMessage: 'Confirm your password' },
  notice: {
    defaultMessage:
      'You have been signed in for a while. Please confirm it’s you to continue with this security-sensitive action.',
  },
  confirm: { defaultMessage: 'Confirm' },
  confirming: { defaultMessage: 'Confirming…' },
})
