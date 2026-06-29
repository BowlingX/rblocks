'use client'

import { useCallback, useState } from 'react'

import { useSearchParams } from 'react-router'

import { authCallbackUrl } from '#app/auth/auth-callback-url.js'
import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { AnonymousLayout } from '#app/layouts/anonymous-layout'
import { fieldErrorSchema } from '#ui/form/json-form'

import { ForgotPasswordFormValues } from './forgot-password-form.js'
import {
  ResetPasswordForm,
  ResetPasswordFormValues,
} from './reset-password-form.js'
import {
  ResetPasswordDonePanel,
  ResetPasswordInvalidPanel,
} from './reset-password-panels.js'
import { messages } from './reset-password-screen.lang.js'
import { useAuthErrorMessage } from './use-auth-error-message.js'
import { type AuthActionResult, useAuthForm } from './use-auth-form.js'

interface ResetPasswordScreenProps {
  /** Reset token from the email link; missing or rejected tokens show the re-request form */
  token: string | null
  /** Error code forwarded by better-auth's redirect (e.g. `INVALID_TOKEN`) */
  error?: string | null
  /** Sets the new password for the given reset token */
  onResetPassword: (
    newPassword: string,
    token: string,
  ) => Promise<AuthActionResult<unknown>>
  /** Requests a fresh reset link */
  onRequestReset: (email: string) => Promise<AuthActionResult<unknown>>
  /** Fires after a successful reset, e.g. to scrub the token from the URL */
  onResetComplete?: () => void
}

function isLinkInvalid(
  token: string | null,
  error: string | null | undefined,
  tokenRejected: boolean,
) {
  return Boolean(error) || !token || tokenRejected
}

export function ResetPasswordScreen({
  token,
  error,
  onResetPassword,
  onRequestReset,
  onResetComplete,
}: ResetPasswordScreenProps) {
  const resolveAuthError = useAuthErrorMessage()
  const [done, setDone] = useState(false)
  const [tokenRejected, setTokenRejected] = useState(false)
  const [resetLinkSent, setResetLinkSent] = useState(false)
  const { extraErrors, submitting, clearExtraErrors, submit } = useAuthForm()

  const handleResetSubmit = useCallback(
    ({ newPassword }: ResetPasswordFormValues) => {
      if (!token) return
      return submit(
        async () => {
          const result = await onResetPassword(newPassword, token)
          if (result.error?.code === 'INVALID_TOKEN') setTokenRejected(true)
          return result
        },
        {
          onSuccess: () => {
            setDone(true)
            onResetComplete?.()
          },
          toErrorSchema: (resetError) =>
            fieldErrorSchema(
              resolveAuthError(resetError, messages.resetFailed),
              'newPassword',
            ),
        },
      )
    },
    [onResetComplete, onResetPassword, resolveAuthError, submit, token],
  )

  const handleRequestSubmit = useCallback(
    ({ email }: ForgotPasswordFormValues) =>
      submit(() => onRequestReset(email), {
        onSuccess: () => setResetLinkSent(true),
        toErrorSchema: (requestError) =>
          fieldErrorSchema(
            resolveAuthError(requestError, messages.resetFailed),
            'email',
          ),
      }),
    [onRequestReset, resolveAuthError, submit],
  )

  if (done) return <ResetPasswordDonePanel />

  if (isLinkInvalid(token, error, tokenRejected)) {
    return (
      <ResetPasswordInvalidPanel
        submitting={submitting}
        sent={resetLinkSent}
        extraErrors={extraErrors}
        onValuesChange={clearExtraErrors}
        onFormSubmit={handleRequestSubmit}
      />
    )
  }

  return (
    <AnonymousLayout>
      <ResetPasswordForm
        submitting={submitting}
        extraErrors={extraErrors}
        onValuesChange={clearExtraErrors}
        onFormSubmit={handleResetSubmit}
      />
    </AnonymousLayout>
  )
}

export function ResetPasswordRoute() {
  const authClient = useAuthClient()
  const { refetch } = useSession()
  const [searchParams, setSearchParams] = useSearchParams()

  const onResetPassword = useCallback(
    (newPassword: string, token: string) =>
      authClient.resetPassword({ newPassword, token }),
    [authClient],
  )

  const onRequestReset = useCallback(
    (email: string) =>
      authClient.requestPasswordReset({
        email,
        redirectTo: authCallbackUrl(),
      }),
    [authClient],
  )

  const onResetComplete = useCallback(() => {
    setSearchParams({}, { replace: true })
    refetch()
  }, [refetch, setSearchParams])

  return (
    <ResetPasswordScreen
      token={searchParams.get('token')}
      error={searchParams.get('error')}
      onResetPassword={onResetPassword}
      onRequestReset={onRequestReset}
      onResetComplete={onResetComplete}
    />
  )
}
