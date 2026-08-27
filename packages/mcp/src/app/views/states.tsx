'use client'

import type { PropsWithChildren } from 'react'

import { Button } from '@rblocks/core/ui/button'
import { Text } from '@rblocks/core/ui/text'
import { FormattedMessage, type MessageDescriptor, useIntl } from 'react-intl'

import type { HostStatus } from '../bridge/host-provider.js'

import { messages } from '../app.lang.js'
import { useReportStateSize } from './use-inline-canvas.js'
import styles from './views.module.css'

type StateBoxProps = PropsWithChildren<{ role?: string; 'aria-busy'?: boolean }>

function StateBox({ children, ...rest }: StateBoxProps) {
  useReportStateSize()
  return (
    <div className={styles['state']} {...rest}>
      {children}
    </div>
  )
}

function Note({
  message,
  ...rest
}: Omit<StateBoxProps, 'children'> & { message: MessageDescriptor }) {
  return (
    <StateBox {...rest}>
      <Text variant="secondary">
        <FormattedMessage {...message} />
      </Text>
    </StateBox>
  )
}

export function Standalone({ editorUrl }: { editorUrl: string }) {
  return (
    <StateBox>
      <Text variant="secondary">
        <FormattedMessage {...messages.standaloneHint} />
      </Text>
      <a href={editorUrl}>
        <FormattedMessage {...messages.openEditor} />
      </a>
    </StateBox>
  )
}

export function Waiting() {
  return <Note message={messages.waiting} />
}

export function Loading() {
  return <Note message={messages.loading} aria-busy />
}

export function Empty() {
  return <Note message={messages.empty} />
}

const HOST_FAILURES: Partial<Record<HostStatus, MessageDescriptor>> = {
  failed: messages.hostUnavailable,
  unverified: messages.hostUnverified,
}

/** The state to show instead of any route while the host link is broken. */
export function hostFailure(status: HostStatus) {
  const message = HOST_FAILURES[status]
  return message ? <Failed message={message} /> : null
}

export function Failed({
  message,
  onRetry,
}: {
  /** A descriptor for the app's own failures; tool errors arrive as text from the server. */
  message: MessageDescriptor | string
  onRetry?: () => void
}) {
  const intl = useIntl()
  return (
    <StateBox role="alert">
      <Text variant="secondary">
        {typeof message === 'string' ? message : intl.formatMessage(message)}
      </Text>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          <FormattedMessage {...messages.retry} />
        </Button>
      )}
    </StateBox>
  )
}
