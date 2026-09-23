'use client'

import type { ReactNode } from 'react'

import styles from './styles.module.css'

export interface ListToolbarProps {
  /** Search control, laid out at a bounded width. */
  search?: ReactNode
  /** Trailing action slot, e.g. a create button. */
  actions?: ReactNode
}

/** Row above a list: search and trailing actions. Counts belong in the grid footer. */
export function ListToolbar({ search, actions }: ListToolbarProps) {
  return (
    <div className={styles['toolbar']}>
      {search ? <div className={styles['search']}>{search}</div> : null}
      {actions ? <div className={styles['actions']}>{actions}</div> : null}
    </div>
  )
}
