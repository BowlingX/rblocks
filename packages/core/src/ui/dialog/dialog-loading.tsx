import type { ReactNode } from 'react'

import { Spinner } from '#ui/spinner'
import { Text } from '#ui/text'

import styles from './styles.module.css'

/** Centered spinner that holds the dialog body open while content loads, with an optional line below. */
export function Loading({ children }: { children?: ReactNode }) {
  return (
    <div className={styles['loading']}>
      <Spinner size="md" />
      {children ? (
        <Text variant="secondary" size="sm">
          {children}
        </Text>
      ) : null}
    </div>
  )
}
