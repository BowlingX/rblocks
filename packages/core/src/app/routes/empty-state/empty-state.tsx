'use client'

import { FormattedMessage } from 'react-intl'

import { Text } from '#ui/text'

import styles from './styles.module.css'

export const EmptyState = () => {
  return (
    <div className={styles['root']}>
      <Text variant="heading2">
        <FormattedMessage defaultMessage="No document open" />
      </Text>
      <Text variant="secondary">
        <FormattedMessage defaultMessage="Create a new page or pick one from the Pages tab." />
      </Text>
    </div>
  )
}
