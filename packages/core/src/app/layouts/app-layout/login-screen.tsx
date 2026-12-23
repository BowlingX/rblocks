'use client'

import { useCallback, useState } from 'react'

import { type IntlShape, useIntl } from 'react-intl'
import { useLocation } from 'react-router'

import { authCallbackUrl } from '#app/auth/auth-callback-url.js'
import { AuthCardSkeleton } from '#app/auth/auth-card-skeleton.jsx'
import { authMessageFor } from '#app/auth/auth-error-messages.js'
import { useAuthClient } from '#app/auth/client.jsx'
import {
  ForgotPasswordForm,
  ForgotPasswordFormValues,
} from '#app/auth/forgot-password-form.jsx'
import { LoginForm, LoginFormValues } from '#app/auth/login-form.jsx'
import { ssoErrorMessage } from '#app/auth/sso/sso-error-message.js'
import { useProviderSignIn } from '#app/auth/sso/use-provider-sign-in.js'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import { TwoFactorLoginForm } from '#app/auth/two-factor-login-form'
import { useAuthForm } from '#app/auth/use-auth-form.js'
import { usePasskeySignIn } from '#app/auth/use-passkey-sign-in.js'
import { AnonymousLayout } from '#app/layouts/anonymous-layout'
import { Alert } from '#ui/alert'
import { fieldErrorSchema } from '#ui/form/json-form'

import { messages } from './login-screen.lang.js'

type AuthClient = ReturnType<typeof useAuthClient>
type LoginOptions = ReturnType<typeof usePublicLoginOptions>
type AuthForm = ReturnType<typeof useAuthForm>
type Step = 'credentials' | 'two-factor' | 'forgot-password'

const PASSKEY_REQUIRED = 'PASSKEY_REQUIRED'

function credentialsErrorSchema(intl: IntlShape, code: string | undefined) {
  const passkeyRequired =
    code === PASSKEY_REQUIRED ? authMessageFor(code) : undefined
  return fieldErrorSchema(
    intl.formatMessage(passkeyRequired ?? messages.invalidCredentials),
    'password',
  )
}

const resetRequestErrorSchema = (intl: IntlShape) =>
  fieldErrorSchema(intl.formatMessage(messages.resetRequestFailed), 'email')

interface LoginLocationState {
  ssoError?: string | null
  invite?: boolean
}

const wantsSecondFactor = (data: unknown) =>
  typeof data === 'object' &&
  data !== null &&
  'twoFactorRedirect' in data &&
  Boolean(data.twoFactorRedirect)

function useCredentialsSignIn(
  authClient: AuthClient,
  form: AuthForm,
  onSecondFactor: () => void,
) {
  const intl = useIntl()
  const { submit } = form

  const onFormSubmit = useCallback(
    (values: LoginFormValues) =>
      submit(() => authClient.signIn.email(values), {
        onSuccess: (data) => {
          if (wantsSecondFactor(data)) onSecondFactor()
        },
        toErrorSchema: ({ code }) => credentialsErrorSchema(intl, code),
      }),
    [authClient, intl, submit, onSecondFactor],
  )

  return { onFormSubmit }
}

function useSsoErrorMessage(
  routed: string | null | undefined,
  providerError: string | null,
) {
  const intl = useIntl()
  if (providerError) return providerError
  return routed === undefined ? null : ssoErrorMessage(intl, routed)
}

function useSecondFactorVerification(authClient: AuthClient) {
  const intl = useIntl()

  const onVerifyTotp = useCallback(
    async (code: string, trustDevice: boolean) => {
      const { error } = await authClient.twoFactor.verifyTotp({
        code,
        trustDevice,
      })
      return error ? intl.formatMessage(messages.totpFailed) : null
    },
    [authClient, intl],
  )

  const onVerifyBackupCode = useCallback(
    async (code: string, trustDevice: boolean) => {
      const { error } = await authClient.twoFactor.verifyBackupCode({
        code,
        trustDevice,
      })
      return error ? intl.formatMessage(messages.backupCodeFailed) : null
    },
    [authClient, intl],
  )

  return { onVerifyTotp, onVerifyBackupCode }
}

function usePasswordReset(
  authClient: AuthClient,
  form: AuthForm,
  onRequested: () => void,
) {
  const intl = useIntl()
  const { submit, clearExtraErrors } = form
  const [sent, setSent] = useState(false)

  const onForgotPassword = useCallback(() => {
    setSent(false)
    clearExtraErrors()
    onRequested()
  }, [clearExtraErrors, onRequested])

  const onForgotPasswordSubmit = useCallback(
    ({ email }: ForgotPasswordFormValues) =>
      submit(
        () =>
          authClient.requestPasswordReset({
            email,
            redirectTo: authCallbackUrl(),
          }),
        {
          onSuccess: () => setSent(true),
          toErrorSchema: () => resetRequestErrorSchema(intl),
        },
      ),
    [authClient, intl, submit],
  )

  return { sent, onForgotPassword, onForgotPasswordSubmit }
}

interface LoginScreenProps {
  /** Prefills the credentials form. */
  email?: string | undefined
}

interface CredentialsStepProps extends LoginScreenProps {
  form: AuthForm
  loginOptions: LoginOptions
  onFormSubmit: (values: LoginFormValues) => void
  /** Absent while passkeys are off */
  onPasskeySignIn: (() => void) | undefined
  onForgotPassword: () => void
}

function CredentialsStep({
  email,
  form,
  loginOptions,
  onFormSubmit,
  onPasskeySignIn,
  onForgotPassword,
}: CredentialsStepProps) {
  const intl = useIntl()
  const routedState = useLocation().state as LoginLocationState | null
  const { onProviderSignIn, error: providerError } = useProviderSignIn()
  const ssoError = useSsoErrorMessage(routedState?.ssoError, providerError)

  if (!loginOptions.ready) return <AuthCardSkeleton rows={3} />

  return (
    <>
      {routedState?.invite ? (
        <Alert variant="info">
          {intl.formatMessage(
            loginOptions.passwordSignInEnabled
              ? messages.inviteWelcome
              : messages.inviteWelcomeProviders,
          )}
        </Alert>
      ) : null}
      {ssoError ? <Alert variant="destructive">{ssoError}</Alert> : null}
      <LoginForm
        email={email}
        submitting={form.submitting}
        extraErrors={form.extraErrors}
        onValuesChange={form.clearExtraErrors}
        onFormSubmit={onFormSubmit}
        onPasskeySignIn={onPasskeySignIn}
        onForgotPassword={onForgotPassword}
        passwordSignIn={loginOptions.passwordSignInEnabled}
        providers={loginOptions.providers}
        onProviderSignIn={onProviderSignIn}
      />
    </>
  )
}

export const LoginScreen = ({ email }: LoginScreenProps) => {
  const authClient = useAuthClient()
  const loginOptions = usePublicLoginOptions()
  const [step, setStep] = useState<Step>('credentials')
  const form = useAuthForm()
  const { clearExtraErrors } = form

  const onPasskeySignIn = usePasskeySignIn(
    loginOptions.ready && loginOptions.passkeySignInEnabled,
  )

  const showSecondFactor = useCallback(() => setStep('two-factor'), [])
  const showPasswordReset = useCallback(() => setStep('forgot-password'), [])
  const onBackToCredentials = useCallback(() => {
    setStep('credentials')
    clearExtraErrors()
  }, [clearExtraErrors])

  const credentials = useCredentialsSignIn(authClient, form, showSecondFactor)
  const secondFactor = useSecondFactorVerification(authClient)
  const passwordReset = usePasswordReset(authClient, form, showPasswordReset)

  return (
    <AnonymousLayout>
      {step === 'credentials' && (
        <CredentialsStep
          email={email}
          form={form}
          loginOptions={loginOptions}
          onFormSubmit={credentials.onFormSubmit}
          onPasskeySignIn={onPasskeySignIn}
          onForgotPassword={passwordReset.onForgotPassword}
        />
      )}
      {step === 'two-factor' && (
        <TwoFactorLoginForm
          onVerifyTotp={secondFactor.onVerifyTotp}
          onVerifyBackupCode={secondFactor.onVerifyBackupCode}
          onBack={onBackToCredentials}
        />
      )}
      {step === 'forgot-password' && (
        <ForgotPasswordForm
          submitting={form.submitting}
          sent={passwordReset.sent}
          extraErrors={form.extraErrors}
          onValuesChange={form.clearExtraErrors}
          onFormSubmit={passwordReset.onForgotPasswordSubmit}
          onBack={onBackToCredentials}
        />
      )}
    </AnonymousLayout>
  )
}
