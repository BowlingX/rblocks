'use client'

import { useIntl } from 'react-intl'

import { Text } from '#ui/text'

import type { ScopeGrant } from './granted-scopes.js'

import { messages } from './authorize-app-screen.lang.js'
import { ScopeGrid } from './scope-grid.js'

interface RequestedScopesProps {
  /** Name of the requesting application, already resolved to a display string. */
  name: string
  /** Requested scopes paired with whether this user is able to grant them. */
  grants: ScopeGrant[]
  /** True when the request asks for an identity only, delegating no authority. */
  signInOnly?: boolean
  /** Scopes the user may grant beyond the request, offered unticked. */
  extras: readonly string[]
  /** The ticked `extras`. */
  selectedExtras: readonly string[]
  onSelectedExtrasChange: (scopes: string[]) => void
}

/** The "{app} will be able to …" block of the consent card. */
export function RequestedScopes({
  name,
  grants,
  signInOnly = false,
  extras,
  selectedExtras,
  onSelectedExtrasChange,
}: RequestedScopesProps) {
  const intl = useIntl()
  return (
    <>
      <Text variant="secondary">
        {intl.formatMessage(
          signInOnly ? messages.wantsIdentity : messages.wantsAccess,
          { name },
        )}
      </Text>
      <ScopeGrid
        grants={grants}
        extras={extras}
        selectedExtras={selectedExtras}
        onSelectedExtrasChange={onSelectedExtrasChange}
      />
      {extras.length > 0 ? (
        <Text variant="secondary" size="sm">
          {intl.formatMessage(messages.extrasHint, { name })}
        </Text>
      ) : null}
    </>
  )
}
