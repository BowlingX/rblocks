'use client'

import { Text } from '#ui/text'

import styles from './styles.module.css'

export const EmptyState = () => {
  return (
    <div className={styles['root']}>
      <Text variant="heading2" as="h2">
        No document open
      </Text>
      <Text variant="secondary">
        Create a new page or pick one from the Pages tab.
      </Text>
    </div>
  )
}
