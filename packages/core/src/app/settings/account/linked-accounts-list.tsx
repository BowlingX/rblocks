'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { Text } from '#ui/text'

import list from '../settings-item-list.module.css'
import { messages } from './linked-accounts.lang.js'

export interface LinkedAccountRow {
  providerId: string
  displayName: string
  /** The better-auth account row id when linked, otherwise null */
  accountId: string | null
  /** False when unlinking would leave no way to sign in */
  canDisconnect: boolean
}

interface LinkedAccountItemProps {
  row: LinkedAccountRow
  busy: boolean
  onConnect: (providerId: string) => void
  onDisconnect: (accountId: string) => void
}

function LinkedAccountItem({
  row,
  busy,
  onConnect,
  onDisconnect,
}: LinkedAccountItemProps) {
  const intl = useIntl()
  const handleClick = useCallback(() => {
    if (row.accountId) onDisconnect(row.accountId)
    else onConnect(row.providerId)
  }, [row.accountId, row.providerId, onConnect, onDisconnect])
  const linked = row.accountId !== null
  const locked = linked && !row.canDisconnect
  return (
    <li className={list['item']}>
      <Text size="sm" truncate className={list['itemLabel']}>
        {row.displayName}
      </Text>
      <Text variant="secondary" size="sm" className={list['itemMeta']}>
        {intl.formatMessage(
          linked ? messages.connected : messages.notConnected,
        )}
      </Text>
      <Button
        variant={linked ? 'ghost' : 'secondary'}
        size="sm"
        disabled={busy || locked}
        title={
          locked ? intl.formatMessage(messages.onlySignInMethod) : undefined
        }
        onClick={handleClick}
      >
        {intl.formatMessage(linked ? messages.disconnect : messages.connect)}
      </Button>
    </li>
  )
}

export interface LinkedAccountsListProps {
  rows: readonly LinkedAccountRow[]
  busy?: boolean
  onConnect: (providerId: string) => void
  onDisconnect: (accountId: string) => void
}

/** Every enabled identity provider with its connect or disconnect action. */
export function LinkedAccountsList({
  rows,
  busy = false,
  onConnect,
  onDisconnect,
}: LinkedAccountsListProps) {
  return (
    <ul className={list['itemList']}>
      {rows.map((row) => (
        <LinkedAccountItem
          key={row.providerId}
          row={row}
          busy={busy}
          onConnect={onConnect}
          onDisconnect={onDisconnect}
        />
      ))}
    </ul>
  )
}
