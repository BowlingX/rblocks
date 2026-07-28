'use client'

import { useMemo } from 'react'

import type { Table } from '@tanstack/react-table'

import { Info } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import {
  type CellContext,
  DataGrid,
  createDataGridColumns,
} from '#ui/data-grid'
import { inlineRow } from '#ui/shared/inline-row.js'
import { Text } from '#ui/text'
import { Tooltip } from '#ui/tooltip'

import type { ScopeGrant } from './granted-scopes.js'

import { messages, scopeMessages } from './authorize-app-screen.lang.js'
import styles from './styles.module.css'

const SCOPE_COLUMN_ID = 'scope'

interface ScopeGridProps {
  /** Requested scopes paired with whether this user is able to grant them. */
  grants: ScopeGrant[]
}

function WithheldSlot({ grantable }: { grantable: boolean }) {
  const intl = useIntl()
  const hint = intl.formatMessage(messages.withheldHint)
  return (
    <span className={styles['withheldSlot']}>
      {!grantable && (
        <Tooltip
          trigger={
            <Info className={styles['withheldIcon']} aria-label={hint} />
          }
        >
          {hint}
        </Tooltip>
      )}
    </span>
  )
}

function scopeLabel(intl: IntlShape, scope: string) {
  const message = scopeMessages[scope]
  return message ? intl.formatMessage(message) : scope
}

// Reserved on every row so labels stay aligned once any row is withheld.
function anyWithheld(table: Table<ScopeGrant>) {
  return table.getRowModel().rows.some((row) => !row.original.grantable)
}

function ScopeCell({ row, table }: CellContext<ScopeGrant, unknown>) {
  const intl = useIntl()
  const { scope, grantable } = row.original
  return (
    <span className={inlineRow()}>
      {anyWithheld(table) && <WithheldSlot grantable={grantable} />}
      <Text variant={grantable ? 'body' : 'secondary'} truncate>
        {scopeLabel(intl, scope)}
      </Text>
    </span>
  )
}

function getRowId(grant: ScopeGrant) {
  return grant.scope
}

/**
 * Requested scopes as a read-only list. The grant is all-or-nothing: the
 * resource requires its scopes together, so a partial grant yields a token that
 * is refused rather than a narrower one. Scopes the user lacks are shown as
 * withheld and are dropped from the grant.
 */
export function ScopeGrid({ grants }: ScopeGridProps) {
  const intl = useIntl()

  const columns = useMemo(
    () =>
      createDataGridColumns<ScopeGrant>([
        {
          id: SCOPE_COLUMN_ID,
          header: () => intl.formatMessage(messages.scopeColumn),
          cell: ScopeCell,
        },
      ]),
    [intl],
  )

  return (
    <DataGrid<ScopeGrant>
      className={styles['scopeGrid']}
      aria-label={intl.formatMessage(messages.scopeColumn)}
      columns={columns}
      data={grants}
      getRowId={getRowId}
      fluidColumnId={SCOPE_COLUMN_ID}
      enableSorting={false}
      enableColumnResizing={false}
      stickyHeader={false}
    />
  )
}
