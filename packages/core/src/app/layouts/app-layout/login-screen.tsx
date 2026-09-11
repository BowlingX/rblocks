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
function usePasskeyAutoFill(
  authClient: ReturnType<typeof useAuthClient>,
  enabled: boolean,
) {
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

export const LoginScreen = () => {
  const intl = useIntl()
  const authClient = useAuthClient()
  const loginOptions = usePublicLoginOptions()
  const routedState = useLocation().state as LoginLocationState | null
  const { message: ssoErrorMessageText, setProviderError } = useSsoError(
    routedState?.ssoError,
  )
  const invited = Boolean(routedState?.invite)
  const [step, setStep] = useState<
    'credentials' | 'two-factor' | 'forgot-password'
  >('credentials')
  const [resetLinkSent, setResetLinkSent] = useState(false)
  const { extraErrors, submitting, clearExtraErrors, submit } = useAuthForm()

  const passkeys = loginOptions.ready && loginOptions.passkeySignInEnabled
  usePasskeyAutoFill(authClient, passkeys)

  const onFormSubmit = useCallback(
    ({ email, password, rememberMe }: LoginFormValues) =>
      submit(() => authClient.signIn.email({ email, password, rememberMe }), {
        onSuccess: (data) => {
          if (
            data &&
            typeof data === 'object' &&
            'twoFactorRedirect' in data &&
            data.twoFactorRedirect
          ) {
            setStep('two-factor')
          }
        },
        toErrorSchema: () => credentialsErrorSchema(intl),
      }),
    [authClient, intl, submit],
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

  const onBackToCredentials = useCallback(() => {
    setStep('credentials')
    clearExtraErrors()
  }, [clearExtraErrors])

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

  const onForgotPassword = useCallback(() => {
    setStep('forgot-password')
    setResetLinkSent(false)
    clearExtraErrors()
  }, [clearExtraErrors])

  const onForgotPasswordSubmit = useCallback(
    ({ email }: ForgotPasswordFormValues) =>
      submit(
        () =>
          authClient.requestPasswordReset({
            email,
            redirectTo: authCallbackUrl(),
          }),
        {
          onSuccess: () => setResetLinkSent(true),
          toErrorSchema: () => resetRequestErrorSchema(intl),
        },
      ),
    [authClient, intl, submit],
  )

  return (
    <AnonymousLayout>
      {step === 'credentials' && loginOptions.ready && (
        <div className={authStyles['screenStack']}>
          {invited ? (
            <Alert variant="info">
              {intl.formatMessage(
                loginOptions.passwordSignInEnabled
                  ? messages.inviteWelcome
                  : messages.inviteWelcomeProviders,
              )}
            </Alert>
          ) : null}
          {ssoErrorMessageText ? (
            <Alert variant="destructive">{ssoErrorMessageText}</Alert>
          ) : null}
          <LoginForm
            submitting={submitting}
            extraErrors={extraErrors}
            onValuesChange={clearExtraErrors}
            onFormSubmit={onFormSubmit}
            onPasskeySignIn={passkeys ? onPasskeySignIn : undefined}
            onForgotPassword={onForgotPassword}
            passwordSignIn={loginOptions.passwordSignInEnabled}
            providers={loginOptions.providers}
            onProviderSignIn={onProviderSignIn}
          />
        </div>
      )}
      {step === 'two-factor' && (
        <TwoFactorLoginForm
          onVerifyTotp={onVerifyTotp}
          onVerifyBackupCode={onVerifyBackupCode}
          onBack={onBackToCredentials}
        />
      )}
      {step === 'forgot-password' && (
        <ForgotPasswordForm
          submitting={submitting}
          sent={resetLinkSent}
          extraErrors={extraErrors}
          onValuesChange={clearExtraErrors}
          onFormSubmit={onForgotPasswordSubmit}
          onBack={onBackToCredentials}
        />
      )}
    </AnonymousLayout>
  )
}
