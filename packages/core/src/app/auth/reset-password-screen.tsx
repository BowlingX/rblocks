'use client'

import { useCallback, useState } from 'react'

import { useNavigate, useSearchParams } from 'react-router'

import { authCallbackUrl } from '#app/auth/auth-callback-url.js'
import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { PasskeyWizard } from '#app/settings/security/passkey-wizard.jsx'
import { fieldErrorSchema } from '#ui/form/json-form'

import type { PublicProvider } from './sso/use-public-login-options.js'

import { ForgotPasswordFormValues } from './forgot-password-form.js'
import { ResetPasswordFormValues } from './reset-password-form.js'
import {
  InviteSignedInPanel,
  ResetPasswordDonePanel,
  ResetPasswordFormPanel,
  ResetPasswordInvalidPanel,
} from './reset-password-panels.js'
import { messages } from './reset-password-screen.lang.js'
import { useProviderSignIn } from './sso/use-provider-sign-in.js'
import { usePublicLoginOptions } from './sso/use-public-login-options.js'
import { useAuthErrorMessage } from './use-auth-error-message.js'
import { type AuthActionResult, useAuthForm } from './use-auth-form.js'
import { useInvitePasskeySetup } from './use-invite-passkey-setup.js'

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
  /** Off leaves an invitation with passkeys and identity providers only */
  passwordSignIn?: boolean
  /** Identity providers an invited user can sign in with instead of choosing a password */
  providers?: readonly PublicProvider[]
  onProviderSignIn?: (providerId: string) => void
  /** Offers an invited user registering a passkey instead of choosing a password */
  onSetUpPasskey?: () => void
  /** Shown when starting a provider sign-in failed */
  providerError?: string | null
}

function isLinkInvalid(
  token: string | null,
  error: string | null | undefined,
  tokenRejected: boolean,
) {
  return Boolean(error) || !token || tokenRejected
}

interface ResetSubmitOptions extends Pick<
  ResetPasswordScreenProps,
  'token' | 'onResetPassword' | 'onResetComplete'
> {
  invite: boolean
  submit: ReturnType<typeof useAuthForm>['submit']
}

/** Sets the new password; a rejected token flips the screen to the invalid-link panel. */
function useResetSubmit({
  token,
  invite,
  submit,
  onResetPassword,
  onResetComplete,
}: ResetSubmitOptions) {
  const resolveAuthError = useAuthErrorMessage()
  const [done, setDone] = useState(false)
  const [tokenRejected, setTokenRejected] = useState(false)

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

  return { done, tokenRejected, handleResetSubmit }
}

export function ResetPasswordScreen({
  token,
  error,
  onResetPassword,
  onRequestReset,
  onResetComplete,
  invite = false,
  ...inviteMethods
}: ResetPasswordScreenProps) {
  const resolveAuthError = useAuthErrorMessage()
  const [resetLinkSent, setResetLinkSent] = useState(false)
  const { extraErrors, submitting, clearExtraErrors, submit } = useAuthForm()
  const { done, tokenRejected, handleResetSubmit } = useResetSubmit({
    token,
    invite,
    submit,
    onResetPassword,
    onResetComplete,
  })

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
    <ResetPasswordFormPanel
      invite={invite}
      submitting={submitting}
      extraErrors={extraErrors}
      onValuesChange={clearExtraErrors}
      onFormSubmit={handleResetSubmit}
      {...inviteMethods}
    />
  )
}

type SharedScreenProps = Pick<
  ResetPasswordScreenProps,
  'token' | 'error' | 'onResetPassword' | 'onRequestReset' | 'onResetComplete'
>

/** An invitation: the setup methods the login settings allow, or a sign-out prompt inside someone else's session. */
function InviteSetup(props: SharedScreenProps) {
  const authClient = useAuthClient()
  const { data: session, isInitialPending } = useSession()
  const loginOptions = usePublicLoginOptions()
  const { onProviderSignIn, error: providerError } =
    useProviderSignIn(authCallbackUrl)
  const passkeySetup = useInvitePasskeySetup()
  const signOut = useCallback(() => {
    void authClient.signOut()
  }, [authClient])

  if (!loginOptions.ready || isInitialPending) return null
  if (session && props.token && !props.error) {
    return (
      <InviteSignedInPanel email={session.user.email} onSignOut={signOut} />
    )
  }

  return (
    <>
      <ResetPasswordScreen
        {...props}
        invite
        passwordSignIn={loginOptions.passwordSignInEnabled}
        providers={loginOptions.providers}
        onProviderSignIn={onProviderSignIn}
        onSetUpPasskey={
          loginOptions.passkeySignInEnabled ? passkeySetup.openSetup : undefined
        }
        providerError={providerError}
      />
      {props.token ? (
        <PasskeyWizard
          open={passkeySetup.open}
          onOpenChange={passkeySetup.onOpenChange}
          onAdded={passkeySetup.onAdded}
          invitation={props.token}
        />
      ) : null}
    </>
  )
}

export function ResetPasswordRoute() {
  const authClient = useAuthClient()
  const { refetch } = useSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const onResetPassword = useCallback(
    (newPassword: string, resetToken: string) =>
      authClient.resetPassword({ newPassword, token: resetToken }),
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

  const screenProps: SharedScreenProps = {
    token: searchParams.get('token'),
    error: searchParams.get('error'),
    onResetPassword,
    onRequestReset,
    onResetComplete,
  }
  return invite ? (
    <InviteSetup {...screenProps} />
  ) : (
    <ResetPasswordScreen {...screenProps} />
  )
}
