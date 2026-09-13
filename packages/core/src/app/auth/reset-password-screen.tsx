'use client'

import { useCallback, useState } from 'react'

import { FormattedMessage } from 'react-intl'
import { useNavigate, useSearchParams } from 'react-router'

import { authCallbackUrl } from '#app/auth/auth-callback-url.js'
import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { AnonymousLayout } from '#app/layouts/anonymous-layout'
import { Alert } from '#ui/alert'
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
import styles from './styles.module.css'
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
  /** The link came from an invitation: the user sets a first password */
  invite?: boolean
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
  invite = false,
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
            // An invitation continues straight to the login screen.
            if (!invite) setDone(true)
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
    [invite, onResetComplete, onResetPassword, resolveAuthError, submit, token],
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
        invite={invite}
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
      <div className={styles['screenStack']}>
        {invite ? (
          <Alert variant="info">
            <FormattedMessage {...messages.inviteWelcome} />
          </Alert>
        ) : null}
        <ResetPasswordForm
          invite={invite}
          submitting={submitting}
          extraErrors={extraErrors}
          onValuesChange={clearExtraErrors}
          onFormSubmit={handleResetSubmit}
        />
      </div>
    </AnonymousLayout>
  )
}

export function ResetPasswordRoute() {
  const authClient = useAuthClient()
  const { refetch } = useSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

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

  // react-doctor-disable-next-line react-doctor/url-prefilled-privileged-action -- only selects invite copy and the post-reset redirect; the reset itself requires the emailed token
  const invite = searchParams.get('invite') === '1'
  const onResetComplete = useCallback(() => {
    refetch()
    // A finished invitation lands on the login screen, which welcomes it;
    // a reset only drops the token from the URL.
    if (invite) navigate('/', { replace: true, state: { invite: true } })
    else setSearchParams({}, { replace: true })
  }, [invite, navigate, refetch, setSearchParams])

  return (
    <ResetPasswordScreen
      token={searchParams.get('token')}
      error={searchParams.get('error')}
      invite={invite}
      onResetPassword={onResetPassword}
      onRequestReset={onRequestReset}
      onResetComplete={onResetComplete}
    />
  )
}
