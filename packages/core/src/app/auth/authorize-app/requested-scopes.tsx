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
}

/** The "{app} will be able to …" block of the consent card. */
export function RequestedScopes({ name, grants }: RequestedScopesProps) {
  const intl = useIntl()
  return (
    <>
      <Text variant="secondary">
        {intl.formatMessage(messages.wantsAccess, { name })}
      </Text>
      <ScopeGrid grants={grants} />
    </>
  )
}
