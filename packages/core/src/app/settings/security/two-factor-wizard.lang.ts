import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  enableTwoFactor: { defaultMessage: 'Enable two-factor authentication' },
  scanTitle: { defaultMessage: 'Scan the QR code' },
  verifyTitle: { defaultMessage: 'Enter the code from your app' },
  doneTitle: { defaultMessage: 'Save your backup codes' },
  codeInvalid: { defaultMessage: 'That code didn’t work. Please try again.' },
  twoFactorEnabled: { defaultMessage: 'Two-factor authentication enabled' },
  backupCodesCopied: { defaultMessage: 'Backup codes copied' },
  continueLabel: { defaultMessage: 'Continue' },
  cancel: { defaultMessage: 'Cancel' },
  tryAgain: { defaultMessage: 'Try again' },
  checking: { defaultMessage: 'Checking…' },
  copyFailed: { defaultMessage: 'Could not copy to clipboard' },
  enableFailed: {
    defaultMessage: 'Could not start authenticator setup. Please try again.',
  },
})
