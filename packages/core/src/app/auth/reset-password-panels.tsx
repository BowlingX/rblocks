'use client'

import type { ComponentProps } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'
import { Link } from 'react-router'

import { AnonymousLayout } from '#app/layouts/anonymous-layout'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Panel } from '#ui/panel'

import { ForgotPasswordForm } from './forgot-password-form.js'
import { ResetPasswordForm } from './reset-password-form.js'
import { messages } from './reset-password-screen.lang.js'
import { SetUpPasskeyButton } from './set-up-passkey-button.js'
import { SignInMethodsCard } from './sign-in-methods-card.js'
import styles from './styles.module.css'

export function ResetPasswordDonePanel() {
  const intl = useIntl()
  return (
    <AnonymousLayout>
      <Panel.Root className={styles['root']}>
        <Panel.Header title={intl.formatMessage(messages.resetPasswordTitle)} />
        <Panel.Body className={styles['fields']}>
          <Alert variant="success">
            {intl.formatMessage(messages.resetDone)}
          </Alert>
        </Panel.Body>
        <Panel.Footer>
          <Button
            variant="primary"
            nativeButton={false}
            render={<Link to="/" />}
          >
            <FormattedMessage defaultMessage="Go to login" />
          </Button>
        </Panel.Footer>
      </Panel.Root>
    </AnonymousLayout>
  )
}

interface InviteSignedInPanelProps {
  email: string
  onSignOut: () => void
}

/** An invitation opened in someone else's session: every setup action would target that account. */
export function InviteSignedInPanel({
  email,
  onSignOut,
}: InviteSignedInPanelProps) {
  const intl = useIntl()
  return (
    <AnonymousLayout>
      <Panel.Root className={styles['root']}>
        <Panel.Header title={intl.formatMessage(messages.setUpAccountTitle)} />
        <Panel.Body className={styles['fields']}>
          <Alert variant="warning">
            {intl.formatMessage(messages.inviteSignedIn, { email })}
          </Alert>
        </Panel.Body>
        <Panel.Footer>
          <Button variant="ghost" nativeButton={false} render={<Link to="/" />}>
            <FormattedMessage defaultMessage="Back to the app" />
          </Button>
          <Button variant="primary" onClick={onSignOut}>
            <FormattedMessage defaultMessage="Sign out" />
          </Button>
        </Panel.Footer>
      </Panel.Root>
    </AnonymousLayout>
  )
}

type ResetPasswordInvalidPanelProps = Pick<
  ComponentProps<typeof ForgotPasswordForm>,
  'submitting' | 'sent' | 'extraErrors' | 'onValuesChange' | 'onFormSubmit'
> & {
  /** An invitation link: resends are up to an administrator, so no reset form. */
  invite?: boolean
}

export function ResetPasswordInvalidPanel({
  invite = false,
  ...props
}: ResetPasswordInvalidPanelProps) {
  return (
    <AnonymousLayout>
      <div className={styles['screenStack']}>
        <Alert variant="destructive">
          <FormattedMessage
            {...(invite ? messages.inviteInvalid : messages.resetInvalid)}
          />
        </Alert>
        {invite ? null : <ForgotPasswordForm {...props} />}
        <Button
          variant="ghost"
          size="sm"
          className={styles['belowCardAction']}
          nativeButton={false}
          render={<Link to="/" />}
        >
          <FormattedMessage defaultMessage="Back to login" />
        </Button>
      </div>
    </AnonymousLayout>
  )
}

type ResetPasswordFormPanelProps = Omit<
  ComponentProps<typeof ResetPasswordForm>,
  'children'
> & {
  /** Off leaves an invitation with passkeys and identity providers only */
  passwordSignIn?: boolean
  /** Offers an invited user registering a passkey instead of choosing a password */
  onSetUpPasskey?: () => void
  /** Shown when starting a provider sign-in failed */
  providerError?: string | null
}

/** The new-password form; an invitation also offers passkeys and identity providers. */
export function ResetPasswordFormPanel({
  invite = false,
  passwordSignIn = true,
  providers,
  onSetUpPasskey,
  providerError,
  ...formProps
}: ResetPasswordFormPanelProps) {
  const intl = useIntl()
  const passkeyAction = onSetUpPasskey ? (
    <SetUpPasskeyButton
      disabled={formProps.submitting}
      onClick={onSetUpPasskey}
    />
  ) : null
  return (
    <AnonymousLayout>
      <div className={styles['screenStack']}>
        {invite ? (
          <Alert variant="info">
            <FormattedMessage {...messages.inviteWelcome} />
          </Alert>
        ) : null}
        {providerError ? (
          <Alert variant="destructive">{providerError}</Alert>
        ) : null}
        {invite && !passwordSignIn ? (
          <SignInMethodsCard
            title={intl.formatMessage(messages.setUpAccountTitle)}
            providers={providers}
            onProviderSignIn={formProps.onProviderSignIn}
            submitting={formProps.submitting ?? false}
          >
            {passkeyAction}
          </SignInMethodsCard>
        ) : (
          <ResetPasswordForm
            invite={invite}
            providers={providers}
            {...formProps}
          >
            {passkeyAction}
          </ResetPasswordForm>
        )}
      </div>
    </AnonymousLayout>
  )
}
