import type { ReactNode } from 'react'

import { emptyState } from '#ui/shared/empty-state.js'

import styles from './styles.module.css'

export interface EmptyStateProps {
  title: ReactNode
  description?: ReactNode
  /** Primary call to action, e.g. a button that creates the first item. */
  action?: ReactNode
}

/** Centered placeholder for lists and panels without content. */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <output className={emptyState({ class: styles['root'] })}>
      <span className={styles['title']}>{title}</span>
      {description ? (
        <span className={styles['description']}>{description}</span>
      ) : null}
      {action ? <span className={styles['action']}>{action}</span> : null}
    </output>
  )
}
