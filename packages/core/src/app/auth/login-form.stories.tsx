import { expect, fn, userEvent } from 'storybook/test'

import preview from '#.storybook/preview'

import {
  SAMPLE_PUBLIC_PROVIDERS,
  withinButtons,
} from './__fixtures__/auth-story-mocks.jsx'
import { withAuthCardWidth } from './auth-card.story-fixtures.js'
import { LoginForm } from './login-form.js'

const meta = preview.meta({
  title: 'Auth/LoginForm',
  component: LoginForm,
  parameters: {
    layout: 'centered',
  },
  decorators: [withAuthCardWidth],
})

/**
 * Credentials login form built on JsonForm.
 */
export const Default = meta.story({
  args: {
    onFormSubmit: fn(),
  },
})

/**
 * With a passkey sign-in alternative in the footer.
 */
export const WithPasskey = meta.story({
  args: {
    onFormSubmit: fn(),
    onPasskeySignIn: fn(),
  },
})

/**
 * With a "Forgot password?" entry point in the footer.
 */
export const WithForgotPassword = meta.story({
  args: {
    onFormSubmit: fn(),
    onForgotPassword: fn(),
  },
})

/**
 * Submitting state disables the submit button.
 */
export const Submitting = meta.story({
  args: {
    onFormSubmit: fn(),
    submitting: true,
  },
})

/**
 * Identity providers appear below the credentials.
 */
export const WithProviders = meta.story({
  args: {
    onFormSubmit: fn(),
    onProviderSignIn: fn(),
    providers: SAMPLE_PUBLIC_PROVIDERS,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = withinButtons(canvasElement)
    await userEvent.click(canvas.getButton('Continue with Google'))
    await expect(args.onProviderSignIn).toHaveBeenCalledWith('google')
  },
})

/**
 * With password sign-in switched off only providers and passkeys remain.
 */
export const PasswordSignInDisabled = meta.story({
  args: {
    onFormSubmit: fn(),
    onProviderSignIn: fn(),
    onPasskeySignIn: fn(),
    onForgotPassword: fn(),
    providers: SAMPLE_PUBLIC_PROVIDERS,
    passwordSignIn: false,
  },
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await expect(canvas.queryByLabelText('E-Mail-Address')).toBeNull()
    await expect(canvas.queryButton('Forgot password?')).toBeNull()
    await expect(canvas.getButton('Continue with Okta')).toBeInTheDocument()
    await expect(canvas.getButton('Sign in with passkey')).toBeInTheDocument()
  },
})
