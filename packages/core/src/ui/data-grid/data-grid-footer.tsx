'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { RefreshButton } from '#ui/refresh-button'
import { Text } from '#ui/text'

import { messages } from './data-grid.lang.js'
import styles from './styles.module.css'

export interface DataGridCount {
  /** Words a count with its noun, e.g. `# users`; use a plural message. */
  label: (count: number) => string
  /** Server total; defaults to the loaded count. */
  total?: number | null
  /** Loaded items when a row groups several; defaults to the row count. */
  loaded?: number
}

interface DataGridFooterProps {
  count?: DataGridCount
  rowCount: number
  actions?: ReactNode
  onRefresh?: () => void
  isRefreshing?: boolean
}

function CountText({
  count,
  rowCount,
}: {
  count: DataGridCount
  rowCount: number
}) {
  const intl = useIntl()
  const loaded = count.loaded ?? rowCount
  const total = Math.max(count.total ?? loaded, loaded)
  const text =
    loaded < total
      ? intl.formatMessage(messages.loadedOfTotal, {
          loaded,
          items: count.label(total),
        })
      : count.label(total)
  return (
    <Text variant="secondary" size="sm" aria-live="polite">
      {text}
    </Text>
  )
}

/** Renders nothing unless the grid counts rows, has footer actions or refreshes. */
export function DataGridFooter({
  count,
  rowCount,
  actions,
  onRefresh,
  isRefreshing,
}: DataGridFooterProps) {
  const intl = useIntl()
  if (!count && !actions && !onRefresh) return null
  return (
    <div className={styles['footer']}>
      {count && rowCount > 0 ? (
        <CountText count={count} rowCount={rowCount} />
      ) : null}
      {actions || onRefresh ? (
        <div className={styles['footerActions']}>
          {actions}
          {onRefresh ? (
            <RefreshButton
              label={intl.formatMessage(messages.refresh)}
              loading={isRefreshing}
              onClick={onRefresh}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
