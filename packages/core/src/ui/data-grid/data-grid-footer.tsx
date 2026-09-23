'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { Text } from '#ui/text'

import { messages } from './data-grid.lang.js'
import styles from './styles.module.css'

export interface DataGridCount {
  /** Words a count with its noun, e.g. `# users`; use a plural message. */
  label: (count: number) => string
  /** Server total; while more pages remain the footer reads "50 of 120 users". Defaults to the loaded count. */
  total?: number | null
  /** Loaded items when a row groups several of them. Defaults to the number of rows. */
  loaded?: number
}

interface DataGridFooterProps {
  count?: DataGridCount
  rowCount: number
  actions?: ReactNode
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
  const total = count.total ?? loaded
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

/** Renders nothing unless the grid counts rows or has footer actions. */
export function DataGridFooter({
  count,
  rowCount,
  actions,
}: DataGridFooterProps) {
  if (!count && !actions) return null
  return (
    <div className={styles['footer']}>
      {count && rowCount > 0 ? (
        <CountText count={count} rowCount={rowCount} />
      ) : null}
      {actions ? (
        <div className={styles['footerActions']}>{actions}</div>
      ) : null}
    </div>
  )
}
