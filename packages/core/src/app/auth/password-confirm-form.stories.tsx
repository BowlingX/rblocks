import { fn } from 'storybook/test'

import preview from '#.storybook/preview'
import { withFormDialog } from '#ui/form/form-dialog/form-dialog.story-fixtures.jsx'

import { PasswordConfirmForm } from './password-confirm-form.js'

const accept = async () => ({ data: { status: true }, error: null })
const reject = async () => ({
  data: null,
  error: { code: 'INVALID_PASSWORD' },
})

const meta = preview.meta({
  title: 'Auth/PasswordConfirmForm',
  component: PasswordConfirmForm,
  parameters: {
    layout: 'centered',
  },
  decorators: [withFormDialog],
  args: {
    title: 'Confirm your password',
    label: 'Confirm',
    submittingLabel: 'Confirming…',
    onSuccess: fn(),
    onCancel: fn(),
  },
})

/**
 * Password prompt for a security-sensitive action, e.g. disabling two-factor
 * authentication.
 */
export const Default = meta.story({
  args: {
    title: 'Disable two-factor authentication',
    label: 'Disable',
    submittingLabel: 'Disabling…',
    submitVariant: 'danger',
    action: accept,
  },
})

/**
 * Re-authentication prompt raised when the session is no longer fresh. The
 * notice explains why the password is being asked for again.
 */
export const Reauthentication = meta.story({
  args: {
    notice:
      'You have been signed in for a while. Please confirm your password to continue with this security-sensitive action.',
    action: accept,
  },
})

/**
 * A rejected password is surfaced as an inline field error.
 */
export const WrongPassword = meta.story({
  args: {
    action: reject,
  },
})
