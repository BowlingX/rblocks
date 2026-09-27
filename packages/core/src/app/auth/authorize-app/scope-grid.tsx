'use client'

import { useCallback, useMemo } from 'react'

import { Info } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { Row, RowSelectionState, Table } from '#ui/data-grid'

import {
  type CellContext,
  DataGrid,
  createDataGridColumns,
} from '#ui/data-grid'
import { inlineRow } from '#ui/shared/inline-row.js'
import { Text } from '#ui/text'
import { Tooltip } from '#ui/tooltip'

import { messages, scopeMessages } from './authorize-app-screen.lang.js'
import { type ScopeGrant, grantableScopes } from './granted-scopes.js'
import styles from './styles.module.css'

const SCOPE_COLUMN_ID = 'scope'

interface ScopeRow {
  scope: string
  grantable: boolean
  optional: boolean
}

interface ScopeGridProps {
  /** Requested scopes paired with whether this user is able to grant them. */
  grants: ScopeGrant[]
  /** Scopes the user may grant beyond the request, offered unticked. */
  extras: readonly string[]
  /** The ticked `extras`. */
  selectedExtras: readonly string[]
  onSelectedExtrasChange: (scopes: string[]) => void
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
function anyWithheld(table: Table<ScopeRow>) {
  return table.getRowModel().rows.some((row) => !row.original.grantable)
}

function ScopeCell({ row, table }: CellContext<ScopeRow, unknown>) {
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

function getRowId(row: ScopeRow) {
  return row.scope
}

function isOptional(row: Row<ScopeRow>) {
  return row.original.optional
}

function scopeRows(grants: ScopeGrant[], extras: readonly string[]) {
  return [
    ...grants.map(({ scope, grantable }) => ({
      scope,
      grantable,
      optional: false,
    })),
    ...extras.map((scope) => ({ scope, grantable: true, optional: true })),
  ]
}

function useExtrasSelection(
  grants: ScopeGrant[],
  extras: readonly string[],
  selectedExtras: readonly string[],
  onSelectedExtrasChange: (scopes: string[]) => void,
) {
  const rowSelection = useMemo(
    () =>
      Object.fromEntries(
        [...grantableScopes(grants), ...selectedExtras].map(
          (scope) => [scope, true] as const,
        ),
      ),
    [grants, selectedExtras],
  )
  const onRowSelectionChange = useCallback(
    (selection: RowSelectionState) =>
      onSelectedExtrasChange(extras.filter((scope) => selection[scope])),
    [extras, onSelectedExtrasChange],
  )
  if (extras.length === 0) return {}
  return {
    enableRowSelection: isOptional,
    enableSelectAll: false,
    rowSelection,
    onRowSelectionChange,
  }
}

/**
 * Requested scopes, granted all-or-nothing, plus extras granted only when ticked.
 * Scopes the user lacks are shown as withheld and dropped from the grant.
 */
export function ScopeGrid({
  grants,
  extras,
  selectedExtras,
  onSelectedExtrasChange,
}: ScopeGridProps) {
  const intl = useIntl()
  const rows = useMemo(() => scopeRows(grants, extras), [grants, extras])
  const selection = useExtrasSelection(
    grants,
    extras,
    selectedExtras,
    onSelectedExtrasChange,
  )
  const header = intl.formatMessage(
    extras.length > 0 ? messages.accessColumn : messages.scopeColumn,
  )

  const columns = useMemo(
    () =>
      createDataGridColumns<ScopeRow>([
        {
          id: SCOPE_COLUMN_ID,
          header: () => header,
          cell: ScopeCell,
        },
      ]),
    [header],
  )

  return (
    <DataGrid.Root<ScopeRow>
      className={styles['scopeGrid']}
      aria-label={header}
      columns={columns}
      data={rows}
      getRowId={getRowId}
      {...selection}
      fluidColumnId={SCOPE_COLUMN_ID}
      enableSorting={false}
      enableColumnResizing={false}
      stickyHeader={false}
    />
  )
}
