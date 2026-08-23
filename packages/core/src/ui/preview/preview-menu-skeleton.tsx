'use client'

import { useIntl } from 'react-intl'

import { messages } from './preview.lang.js'
import styles from './styles.module.css'

export interface MenuSkeletonProps {
  /** Number of control-sized placeholder pills to render. */
  controls?: number
}

/** Pulsing placeholder for topbar menu controls while a lazy chunk loads. */
export function MenuSkeleton({ controls = 3 }: MenuSkeletonProps) {
  const intl = useIntl()
  return (
    <output
      aria-busy="true"
      aria-label={intl.formatMessage(messages.loading)}
      className={styles['menuSkeleton']}
    >
      {Array.from({ length: controls }, (_, index) => (
        <span key={index} className={styles['menuSkeletonControl']} />
      ))}
    </output>
  )
}
