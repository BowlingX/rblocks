'use client'

import { type CSSProperties, useMemo } from 'react'

import type { Row } from '@tanstack/react-table'

import { ChevronRight } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import { messages } from './data-grid.lang.js'
import styles from './styles.module.css'

const INDENT_PER_LEVEL = 16

interface ExpandToggleProps<TData> {
  row: Row<TData>
}

export function ExpandToggle<TData>({ row }: ExpandToggleProps<TData>) {
  const intl = useIntl()
  const indentStyle = useMemo<CSSProperties>(
    () => ({ marginInlineStart: row.depth * INDENT_PER_LEVEL }),
    [row.depth],
  )

  if (!row.getCanExpand()) {
    return (
      <span
        className={styles['expandPlaceholder']}
        style={indentStyle}
        aria-hidden
      />
    )
  }

  const isExpanded = row.getIsExpanded()
  return (
    <IconButton
      className={styles['expandToggle']}
      style={indentStyle}
      variant="ghost"
      size="sm"
      aria-label={intl.formatMessage(
        isExpanded ? messages.collapseRow : messages.expandRow,
      )}
      aria-expanded={isExpanded}
      data-expanded={isExpanded || undefined}
      onClick={row.getToggleExpandedHandler()}
    >
      <ChevronRight className={styles['expandToggleIcon']} />
    </IconButton>
  )
}
