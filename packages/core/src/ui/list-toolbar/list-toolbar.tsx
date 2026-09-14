'use client'

import type { ReactNode } from 'react'

import { Text } from '#ui/text'

import styles from './styles.module.css'

export interface ListToolbarProps {
  /** Search control, laid out at a bounded width. */
  search?: ReactNode
  /** Short summary next to the search, e.g. a result count. */
  summary?: ReactNode
  /** Trailing action slot, e.g. a create button. */
  actions?: ReactNode
}

/** Row above a list: search, a summary and trailing actions. */
export function ListToolbar({ search, summary, actions }: ListToolbarProps) {
  return (
    <div className={styles['toolbar']}>
      {search ? <div className={styles['search']}>{search}</div> : null}
      {summary ? (
        <Text variant="secondary" size="sm">
          {summary}
        </Text>
      ) : null}
      {actions ? <div className={styles['actions']}>{actions}</div> : null}
    </div>
  )
}
