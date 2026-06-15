'use client'

import { FormattedMessage, useIntl } from 'react-intl'
import { Link, useSearchParams } from 'react-router'

import { AnonymousLayout } from '#app/layouts/anonymous-layout'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Panel } from '#ui/panel'

import { messages } from './email-changed-screen.lang.js'
import styles from './styles.module.css'

interface EmailChangedScreenProps {
  error?: string | null
}

export function EmailChangedScreen({ error }: EmailChangedScreenProps) {
  const intl = useIntl()
  return (
    <AnonymousLayout>
      <Panel.Root className={styles['root']}>
        <Panel.Header title={intl.formatMessage(messages.emailChangeTitle)} />
        <Panel.Body className={styles['fields']}>
          {error ? (
            <Alert variant="destructive">
              <FormattedMessage defaultMessage="This link is invalid or has expired. Please request the email change again." />
            </Alert>
          ) : (
            <Alert variant="success">
              <FormattedMessage defaultMessage="Thanks for confirming. We’ve now sent a verification link to your new address — the change completes once you confirm it there." />
            </Alert>
          )}
        </Panel.Body>
        <Panel.Footer>
          <Button
            variant="primary"
            nativeButton={false}
            render={<Link to="/" />}
          >
            <FormattedMessage defaultMessage="Open app" />
          </Button>
        </Panel.Footer>
      </Panel.Root>
    </AnonymousLayout>
  )
}

export function EmailChangedRoute() {
  const [searchParams] = useSearchParams()
  return <EmailChangedScreen error={searchParams.get('error')} />
}
