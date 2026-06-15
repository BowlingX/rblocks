'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import { authCallbackUrl } from '#app/auth/auth-callback-url.js'
import { useAuthClient } from '#app/auth/client.jsx'
import {
  ForgotPasswordForm,
  ForgotPasswordFormValues,
} from '#app/auth/forgot-password-form.jsx'
import { LoginForm, LoginFormValues } from '#app/auth/login-form.jsx'
import { PASSKEY_CANCEL_CODES } from '#app/auth/passkey-errors.js'
import { TwoFactorLoginForm } from '#app/auth/two-factor-login-form'
import { useAuthForm } from '#app/auth/use-auth-form.js'
import { AnonymousLayout } from '#app/layouts/anonymous-layout'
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

export const LoginScreen = () => {
  const intl = useIntl()
  const authClient = useAuthClient()
  const [step, setStep] = useState<
    'credentials' | 'two-factor' | 'forgot-password'
  >('credentials')
  const [resetLinkSent, setResetLinkSent] = useState(false)
  const { extraErrors, submitting, clearExtraErrors, submit } = useAuthForm()
  const autoFillStarted = useRef(false)

  useEffect(() => {
    if (autoFillStarted.current) return
    autoFillStarted.current = true
    const startAutoFill = async () => {
      if (await conditionalMediationAvailable()) {
        void authClient.signIn.passkey({ autoFill: true })
      }
    }
    void startAutoFill()
  }, [authClient])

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
      {step === 'credentials' && (
        <LoginForm
          submitting={submitting}
          extraErrors={extraErrors}
          onValuesChange={clearExtraErrors}
          onFormSubmit={onFormSubmit}
          onPasskeySignIn={onPasskeySignIn}
          onForgotPassword={onForgotPassword}
        />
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
