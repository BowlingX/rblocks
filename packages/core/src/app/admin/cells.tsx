'use client'

import type { RowData } from '@tanstack/react-table'

import { useIntl } from 'react-intl'

import type { CellContext } from '#ui/data-grid'

import { Badge } from '#ui/badge'
import { CopyButton } from '#ui/copy-button'

import { messages } from './admin-dialog.lang.js'
import styles from './styles.module.css'

/** Monospace identifier with a copy button; the column's accessor supplies the id. */
export function IdCell<TData extends RowData>({
  getValue,
}: CellContext<TData, unknown>) {
  const id = String(getValue() ?? '')
  return (
    <span className={styles['idCell']}>
      <span className={styles['mono']}>{id}</span>
      <CopyButton value={id} />
    </span>
  )
}

/** Enabled or disabled badge; the column's accessor supplies the boolean. */
export function EnabledCell<TData extends RowData>({
  getValue,
}: CellContext<TData, unknown>) {
  const intl = useIntl()
  const enabled = Boolean(getValue())
  return (
    <Badge variant={enabled ? 'success' : 'neutral'}>
      {intl.formatMessage(enabled ? messages.enabled : messages.disabled)}
    </Badge>
  )
}
