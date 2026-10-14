'use client'

import type { PropsWithChildren, ReactNode } from 'react'

import { FormattedMessage } from 'react-intl'

import { Button } from '#ui/button'
import { Text } from '#ui/text'

import { messages } from './preview.lang.js'
import styles from './styles.module.css'
import { usePreviewExit } from './use-preview-mode.js'

function StateMessage({
  title,
  description,
  children,
}: PropsWithChildren<{
  title: ReactNode
  description?: ReactNode
}>) {
  const exit = usePreviewExit()
  return (
    <div className={styles['state']}>
      <div className={styles['stateContent']}>
        <Text variant="heading3">{title}</Text>
        {description && <Text variant="secondary">{description}</Text>}
        <div className={styles['stateActions']}>
          {children}
          <Button variant="secondary" onClick={exit}>
            <FormattedMessage {...messages.exitPreview} />
          </Button>
        </div>
      </div>
    </div>
  )
}

export function PreviewNotFoundState() {
  return (
    <StateMessage
      title={<FormattedMessage {...messages.notFoundTitle} />}
      description={<FormattedMessage {...messages.notFoundDescription} />}
    />
  )
}

export function PreviewNoLiveState() {
  return (
    <StateMessage
      title={<FormattedMessage {...messages.noLiveTitle} />}
      description={<FormattedMessage {...messages.noLiveDescription} />}
    />
  )
}

export function PreviewNoVariantState() {
  return (
    <StateMessage
      title={<FormattedMessage {...messages.noVariantTitle} />}
      description={<FormattedMessage {...messages.noVariantDescription} />}
    />
  )
}

export function PreviewErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <StateMessage title={<FormattedMessage {...messages.errorTitle} />}>
      <Button onClick={onRetry}>
        <FormattedMessage {...messages.retry} />
      </Button>
    </StateMessage>
  )
}
