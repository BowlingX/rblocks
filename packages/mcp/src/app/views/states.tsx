'use client'

import type { PropsWithChildren } from 'react'

import { Button } from '@rblocks/core/ui/button'
import { ErrorDetails } from '@rblocks/core/ui/error-details'
import { Text } from '@rblocks/core/ui/text'
import { FormattedMessage, type MessageDescriptor, useIntl } from 'react-intl'
import { useRouteError } from 'react-router'

import type { HostStatus } from '../bridge/host-provider.js'

import { messages } from '../app.lang.js'
import { useReportStateSize } from './use-inline-canvas.js'
import styles from './views.module.css'

type StateBoxProps = PropsWithChildren<{ role?: string; 'aria-busy'?: boolean }>

function StateBox({ children, ...rest }: StateBoxProps) {
  const ref = useReportStateSize()
  return (
    <div ref={ref} className={styles['state']} {...rest}>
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
      <Text variant="secondary">
        <a href={editorUrl}>
          <FormattedMessage {...messages.openEditor} />
        </a>
      </Text>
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

export function HostGate({
  status,
  children,
}: PropsWithChildren<{ status: HostStatus }>) {
  const message = HOST_FAILURES[status]
  return message ? <Failed message={message} /> : children
}

/** A descriptor for the app's own failures; tool errors arrive as text from the server. */
export function useProblemText(problem: MessageDescriptor | string | null) {
  const intl = useIntl()
  return problem === null || typeof problem === 'string'
    ? problem
    : intl.formatMessage(problem)
}

export function Failed({
  message,
  onRetry,
  error,
}: {
  message: MessageDescriptor | string
  onRetry?: () => void
  /** A caught render error, shown as a copyable stack trace. */
  error?: unknown
}) {
  return (
    <StateBox role="alert">
      <Text variant="secondary">{useProblemText(message)}</Text>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          <FormattedMessage {...messages.retry} />
        </Button>
      )}
      {error !== undefined && <ErrorDetails error={error} />}
    </StateBox>
  )
}

/** Route error boundary: a view that threw while rendering. */
export function RouteFailed() {
  return <Failed message={messages.renderFailed} error={useRouteError()} />
}
