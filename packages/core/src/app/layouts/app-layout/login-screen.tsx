'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { type IntlShape, useIntl } from 'react-intl'
import { useLocation } from 'react-router'

import { authCallbackUrl } from '#app/auth/auth-callback-url.js'
import { useAuthClient } from '#app/auth/client.jsx'
import {
  ForgotPasswordForm,
  ForgotPasswordFormValues,
} from '#app/auth/forgot-password-form.jsx'
import { LoginForm, LoginFormValues } from '#app/auth/login-form.jsx'
import { PASSKEY_CANCEL_CODES } from '#app/auth/passkey-errors.js'
import { ssoErrorMessage } from '#app/auth/sso/sso-error-message.js'
import { startProviderSignIn } from '#app/auth/sso/start-provider-sign-in.js'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import authStyles from '#app/auth/styles.module.css'
import { TwoFactorLoginForm } from '#app/auth/two-factor-login-form'
import { useAuthForm } from '#app/auth/use-auth-form.js'
import { AnonymousLayout } from '#app/layouts/anonymous-layout'
import { Alert } from '#ui/alert'
import { fieldErrorSchema } from '#ui/form/json-form'

import { messages } from './login-screen.lang.js'

type AuthClient = ReturnType<typeof useAuthClient>
type LoginOptions = ReturnType<typeof usePublicLoginOptions>
type AuthForm = ReturnType<typeof useAuthForm>
type Step = 'credentials' | 'two-factor' | 'forgot-password'

async function conditionalMediationAvailable() {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false
  try {
    return (
      (await PublicKeyCredential.isConditionalMediationAvailable?.()) ?? false
    )
  } catch {
    return false
  }
}

const credentialsErrorSchema = (intl: IntlShape) =>
  fieldErrorSchema(intl.formatMessage(messages.invalidCredentials), 'password')

const passkeyErrorSchema = (intl: IntlShape) =>
  fieldErrorSchema(intl.formatMessage(messages.passkeyFailed), 'password')

const resetRequestErrorSchema = (intl: IntlShape) =>
  fieldErrorSchema(intl.formatMessage(messages.resetRequestFailed), 'email')

interface LoginLocationState {
  ssoError?: string | null
  invite?: boolean
}

function useSsoError(routed: string | null | undefined) {
  const intl = useIntl()
  const [providerError, setProviderError] = useState<string | null>(null)
  const message =
    providerError ??
    (routed === undefined ? null : ssoErrorMessage(intl, routed))
  return { message, setProviderError }
}

/** Offers browser-mediated passkey autofill once, and only while passkeys are allowed. */
function usePasskeyAutoFill(authClient: AuthClient, enabled: boolean) {
  const started = useRef(false)
  useEffect(() => {
    if (!enabled || started.current) return
    started.current = true
    const startAutoFill = async () => {
      if (await conditionalMediationAvailable()) {
        void authClient.signIn.passkey({ autoFill: true })
      }
    }
    void startAutoFill()
  }, [authClient, enabled])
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
        toErrorSchema: () => credentialsErrorSchema(intl),
      }),
    [authClient, intl, submit, onSecondFactor],
  )

  const onPasskeySignIn = useCallback(() => {
    void submit(
      async () => {
        const result = await authClient.signIn.passkey()
        const cancelled =
          result?.error &&
          'code' in result.error &&
          PASSKEY_CANCEL_CODES.has(result.error.code)
        if (!result || cancelled) return { data: null, error: null }
        return result
      },
      { toErrorSchema: () => passkeyErrorSchema(intl) },
    )
  }, [authClient, intl, submit])

  return { onFormSubmit, onPasskeySignIn }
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

interface CredentialsStepProps {
  form: AuthForm
  loginOptions: LoginOptions
  passkeys: boolean
  onFormSubmit: (values: LoginFormValues) => void
  onPasskeySignIn: () => void
  onForgotPassword: () => void
}

function CredentialsStep({
  form,
  loginOptions,
  passkeys,
  onFormSubmit,
  onPasskeySignIn,
  onForgotPassword,
}: CredentialsStepProps) {
  const intl = useIntl()
  const authClient = useAuthClient()
  const routedState = useLocation().state as LoginLocationState | null
  const { message: ssoError, setProviderError } = useSsoError(
    routedState?.ssoError,
  )

  const onProviderSignIn = useCallback(
    (providerId: string) => {
      const start = async () => {
        if (!(await startProviderSignIn(authClient, providerId))) {
          setProviderError(ssoErrorMessage(intl, null))
        }
      }
      void start()
    },
    [authClient, intl, setProviderError],
  )

  if (!loginOptions.ready) return null

  return (
    <div className={authStyles['screenStack']}>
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
        submitting={form.submitting}
        extraErrors={form.extraErrors}
        onValuesChange={form.clearExtraErrors}
        onFormSubmit={onFormSubmit}
        onPasskeySignIn={passkeys ? onPasskeySignIn : undefined}
        onForgotPassword={onForgotPassword}
        passwordSignIn={loginOptions.passwordSignInEnabled}
        providers={loginOptions.providers}
        onProviderSignIn={onProviderSignIn}
      />
    </div>
  )
}

export const LoginScreen = () => {
  const authClient = useAuthClient()
  const loginOptions = usePublicLoginOptions()
  const [step, setStep] = useState<Step>('credentials')
  const form = useAuthForm()
  const { clearExtraErrors } = form

  const passkeys = loginOptions.ready && loginOptions.passkeySignInEnabled
  usePasskeyAutoFill(authClient, passkeys)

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
          form={form}
          loginOptions={loginOptions}
          passkeys={passkeys}
          onFormSubmit={credentials.onFormSubmit}
          onPasskeySignIn={credentials.onPasskeySignIn}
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
