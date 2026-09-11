import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  twoFactorDisabled: {
    defaultMessage: 'Two-factor authentication disabled',
  },
  disableTwoFactor: {
    defaultMessage: 'Disable two-factor authentication',
  },
  disable: { defaultMessage: 'Disable' },
  disabling: { defaultMessage: 'Disabling…' },
  disableDescription: {
    defaultMessage:
      'Signing in will no longer ask for a code from your authenticator app.',
  },
  disableFailed: {
    defaultMessage: 'Could not disable two-factor authentication.',
  },
})
