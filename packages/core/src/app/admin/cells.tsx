'use client'

import type { RowData } from '@tanstack/react-table'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import type { CellContext } from '#ui/data-grid'

import { Badge } from '#ui/badge'
import { CopyButton } from '#ui/copy-button'
import { truncate } from '#ui/shared/truncate.js'

import { messages } from './admin-dialog.lang.js'
import styles from './cells.module.css'

/** Monospace identifier behind a copy button; the column's accessor supplies the id. */
export function IdCell<TData extends RowData>({
  getValue,
}: CellContext<TData, unknown>) {
  const id = String(getValue() ?? '')
  return (
    <span className={styles['idCell']}>
      <CopyButton value={id} />
      <span className={cx(styles['mono'], truncate())}>{id}</span>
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
