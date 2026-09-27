'use client'

import { useCallback, useState } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { AnonymousLayout } from '#app/layouts/anonymous-layout'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Panel } from '#ui/panel'
import { Text } from '#ui/text'

import type { RedirectTarget } from './authorize-request.js'
import type { ScopeGrant } from './granted-scopes.js'

import { messages } from './authorize-app-screen.lang.js'
import { ClientIdentity } from './client-identity.js'
import {
  canGrant,
  conveysAuthority,
  grantableScopes,
} from './granted-scopes.js'
import { RequestedScopes } from './requested-scopes.js'
import styles from './styles.module.css'

const NO_SCOPES: readonly string[] = []

export interface AuthorizeAppClient {
  clientId: string
  clientName?: string | null
  clientUri?: string | null
}

interface AuthorizeAppScreenProps {
  /** The application asking for access, as registered with the authorization server. */
  client: AuthorizeAppClient
  /** Requested scopes paired with whether this user is able to grant them. */
  grants: ScopeGrant[]
  /** Scopes the user may grant beyond the request, offered unticked. */
  extras?: readonly string[]
  /** Signed redirect target the flow returns to. */
  redirect?: RedirectTarget | null
  submitting?: boolean
  /** Message shown above the request when authorization could not be completed. */
  error?: string | null
  /** Receives every requested scope this user is able to delegate, plus the ticked extras. */
  onAccept: (scopes: string[]) => void
  onDeny: () => void
}

function ConsentActions({
  submitting,
  canSubmit,
  onAccept,
  onDeny,
}: {
  submitting: boolean
  canSubmit: boolean
  onAccept: () => void
  onDeny: () => void
}) {
  return (
    <Panel.Footer>
      <Button variant="secondary" disabled={submitting} onClick={onDeny}>
        <FormattedMessage defaultMessage="Cancel" />
      </Button>
      <Button
        variant="primary"
        disabled={submitting || !canSubmit}
        onClick={onAccept}
      >
        {submitting ? (
          <FormattedMessage defaultMessage="Authorizing…" />
        ) : (
          <FormattedMessage defaultMessage="Authorize" />
        )}
      </Button>
    </Panel.Footer>
  )
}

/**
 * Consent screen for the OAuth authorization-code flow. The decision is
 * all-or-nothing: a resource requires its scopes together, so granting a subset
 * would yield a token that is refused rather than one with narrower reach.
 * Scopes the user does not hold are listed as withheld and left out. Extras are
 * granted on top only when ticked.
 */
export function AuthorizeAppScreen({
  client,
  grants,
  extras = NO_SCOPES,
  redirect,
  submitting = false,
  error,
  onAccept,
  onDeny,
}: AuthorizeAppScreenProps) {
  const intl = useIntl()
  const name = client.clientName || intl.formatMessage(messages.unknownClient)
  const canGrantAnything = canGrant(grants)
  const signInOnly = !conveysAuthority(grants)
  const keepsConnection = grants.some((grant) => grant.kind === 'session')

  const [selectedExtras, setSelectedExtras] = useState<string[]>([])

  const handleAccept = useCallback(
    () => onAccept([...grantableScopes(grants), ...selectedExtras]),
    [onAccept, grants, selectedExtras],
  )

  return (
    <AnonymousLayout>
      {error && <Alert variant="destructive">{error}</Alert>}
      <Panel.Root>
        <Panel.Header title={intl.formatMessage(messages.title)} />
        <Panel.Body className={styles['body']}>
          <ClientIdentity
            name={name}
            uri={client.clientUri}
            redirect={redirect}
          />
          {canGrantAnything ? (
            <>
              <RequestedScopes
                name={name}
                grants={grants}
                signInOnly={signInOnly}
                extras={extras}
                selectedExtras={selectedExtras}
                onSelectedExtrasChange={setSelectedExtras}
              />
              {keepsConnection && (
                <Text variant="secondary" size="sm">
                  <FormattedMessage defaultMessage="The connection lapses after 30 days without use." />
                </Text>
              )}
            </>
          ) : (
            <Alert variant="warning">
              {intl.formatMessage(messages.nothingGrantable)}
            </Alert>
          )}
        </Panel.Body>
        <ConsentActions
          submitting={submitting}
          canSubmit={canGrantAnything}
          onAccept={handleAccept}
          onDeny={onDeny}
        />
      </Panel.Root>
    </AnonymousLayout>
  )
}
