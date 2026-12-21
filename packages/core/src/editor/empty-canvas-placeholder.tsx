'use client'

import type { ReactNode } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { Text } from '#ui/text'

import { EMPTY_ROOT_DROP_ATTR } from './empty-canvas-placeholder.constants.js'
import { messages } from './empty-canvas-placeholder.lang.js'
import styles from './empty-canvas-placeholder.module.css'

export function EmptyCanvasPlaceholder({ children }: { children?: ReactNode }) {
  const intl = useIntl()
  return (
    <section
      className={styles['root']}
      {...{ [EMPTY_ROOT_DROP_ATTR]: 'true' }}
      aria-label={intl.formatMessage(messages.emptyCanvas)}
    >
      {children ?? (
        <div className={styles['hint']}>
          <Text variant="body" bold>
            <FormattedMessage defaultMessage="Drop a component here" />
          </Text>
          <Text variant="secondary" size="sm">
            <FormattedMessage defaultMessage="Drag from the Components panel or the Tree" />
          </Text>
        </div>
      )}
    </section>
  )
}
