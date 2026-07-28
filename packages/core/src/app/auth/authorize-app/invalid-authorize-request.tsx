'use client'

import { FormattedMessage, useIntl } from 'react-intl'
import { Link } from 'react-router'

import { AnonymousLayout } from '#app/layouts/anonymous-layout'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Panel } from '#ui/panel'

import { messages } from './authorize-app-screen.lang.js'

interface InvalidAuthorizeRequestProps {
  /** Why the authorization request could not be read. */
  message: string
}

/** Shown when the authorize route is opened without a valid signed query. */
export function InvalidAuthorizeRequest({
  message,
}: InvalidAuthorizeRequestProps) {
  const intl = useIntl()
  return (
    <AnonymousLayout>
      <Panel.Root>
        <Panel.Header title={intl.formatMessage(messages.title)} />
        <Panel.Body>
          <Alert variant="destructive">{message}</Alert>
        </Panel.Body>
        <Panel.Footer>
          <Button
            variant="primary"
            nativeButton={false}
            render={<Link to="/" />}
          >
            <FormattedMessage defaultMessage="Go to the editor" />
          </Button>
        </Panel.Footer>
      </Panel.Root>
    </AnonymousLayout>
  )
}
