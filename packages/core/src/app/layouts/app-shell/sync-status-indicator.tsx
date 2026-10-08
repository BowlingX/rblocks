'use client'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { ConnectionStatus, DocumentLifecycle, SyncStatus } from '#editor'

import { useDebouncedValue } from '#ui/shared/use-debounced-value.js'
import { StatusIndicator, type StatusTone } from '#ui/status-indicator'

import { messages } from './sync-status-indicator.lang.js'

interface IndicatorDescriptor {
  tone: StatusTone
  label: MessageDescriptor
  detail?: MessageDescriptor
}

const LIFECYCLE_INDICATORS: Partial<
  Record<DocumentLifecycle, IndicatorDescriptor>
> = {
  idle: { tone: 'idle', label: messages.noDocument },
  loading: { tone: 'busy', label: messages.loadingDocument },
  switching: { tone: 'busy', label: messages.loadingNewDocument },
}

const CONNECTION_INDICATORS: Partial<
  Record<ConnectionStatus, IndicatorDescriptor>
> = {
  disconnected: {
    tone: 'warn',
    label: messages.offline,
    detail: messages.reconnecting,
  },
  connecting: { tone: 'busy', label: messages.connecting },
}

const SETTLE_MS = 250

const SAVING: IndicatorDescriptor = { tone: 'busy', label: messages.saving }
const SAVED: IndicatorDescriptor = { tone: 'ok', label: messages.saved }
const OFFLINE: IndicatorDescriptor = {
  tone: 'warn',
  label: messages.offline,
  detail: messages.changesSavedLocally,
}

export interface SyncStatusIndicatorProps {
  lifecycle: DocumentLifecycle
  connection: ConnectionStatus | null
  sync: SyncStatus | null
  online: boolean
}

type Resolver = (
  inputs: SyncStatusIndicatorProps,
) => IndicatorDescriptor | undefined

const RESOLVERS: Resolver[] = [
  ({ online }) => (online ? undefined : OFFLINE),
  ({ lifecycle }) => LIFECYCLE_INDICATORS[lifecycle],
  ({ connection }) =>
    connection ? CONNECTION_INDICATORS[connection] : undefined,
  ({ sync }) => (sync === 'syncing' ? SAVING : undefined),
]

function indicatorFor(inputs: SyncStatusIndicatorProps) {
  for (const resolver of RESOLVERS) {
    const result = resolver(inputs)
    if (result) return result
  }
  return SAVED
}

/** Maps document sync signals to a `StatusIndicator`; states shorter than `SETTLE_MS` never show. */
export function SyncStatusIndicator(props: SyncStatusIndicatorProps) {
  const intl = useIntl()
  const { tone, label, detail } = useDebouncedValue(
    indicatorFor(props),
    SETTLE_MS,
  )
  return (
    <StatusIndicator
      tone={tone}
      label={intl.formatMessage(label)}
      detail={detail ? intl.formatMessage(detail) : undefined}
    />
  )
}
