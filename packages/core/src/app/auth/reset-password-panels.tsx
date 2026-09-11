'use client'

import type { ComponentProps } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'
import { Link } from 'react-router'

import { AnonymousLayout } from '#app/layouts/anonymous-layout'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Panel } from '#ui/panel'

import { ForgotPasswordForm } from './forgot-password-form.js'
import { messages } from './reset-password-screen.lang.js'
import styles from './styles.module.css'

export function ResetPasswordDonePanel({
  invite = false,
}: {
  invite?: boolean
}) {
  const intl = useIntl()
  return (
    <AnonymousLayout>
      <Panel.Root className={styles['root']}>
        <Panel.Header
          title={intl.formatMessage(
            invite ? messages.setPasswordTitle : messages.resetPasswordTitle,
          )}
        />
        <Panel.Body className={styles['fields']}>
          <Alert variant="success">
            {intl.formatMessage(
              invite ? messages.inviteDone : messages.resetDone,
            )}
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
          {invite ? (
            <FormattedMessage {...messages.inviteInvalid} />
          ) : (
            <FormattedMessage defaultMessage="This reset link is invalid or has expired. Please request a new one." />
          )}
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
