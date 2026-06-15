import { fn } from 'storybook/test'

import preview from '#.storybook/preview'

import { TwoFactorLoginForm } from './two-factor-login-form.js'

const meta = preview.meta({
  title: 'Auth/TwoFactorLoginForm',
  component: TwoFactorLoginForm,
  parameters: {
    layout: 'centered',
  },
  decorators: [
    (Story) => (
      <div style={{ width: 360 }}>
        <Story />
      </div>
    ),
  ],
})

const verifyOk = async () => null
const verifyFail = async () => 'That code didn’t work. Please try again.'

/**
 * Second login step shown after password sign-in when two-factor
 * authentication is enabled. Accepts a TOTP code or a backup code.
 */
export const Default = meta.story({
  args: {
    onVerifyTotp: verifyOk,
    onVerifyBackupCode: verifyOk,
    onBack: fn(),
  },
})

/**
 * Verification failure shows an inline error and keeps the form usable.
 */
export const WithError = meta.story({
  args: {
    onVerifyTotp: verifyFail,
    onVerifyBackupCode: verifyFail,
    onBack: fn(),
  },
})
