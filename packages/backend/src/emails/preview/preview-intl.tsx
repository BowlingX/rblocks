import type { ReactNode } from 'react'

import type { IntlShape, MessageDescriptor } from 'react-intl'

import { RawIntlProvider } from 'react-intl'

import { createServerIntl } from '#lib/i18n/intl.js'

import sourceMessages from '../../lib/i18n/lang/en.json' with { type: 'json' }

const idByDefaultMessage = new Map<string, string>(
  Object.entries(sourceMessages).map(([id, message]) => [
    message.defaultMessage,
    id,
  ]),
)

function previewMessageId(defaultMessage: string) {
  return idByDefaultMessage.get(defaultMessage) ?? (defaultMessage || 'preview')
}

function resolveDescriptor(descriptor: MessageDescriptor) {
  if (descriptor.id) return descriptor
  const defaultMessage =
    typeof descriptor.defaultMessage === 'string'
      ? descriptor.defaultMessage
      : ''
  return { ...descriptor, id: previewMessageId(defaultMessage) }
}

function toPreviewIntl(intl: IntlShape) {
  const base = intl.formatMessage as (
    descriptor: MessageDescriptor,
    values?: Record<string, unknown>,
    opts?: unknown,
  ) => string
  const formatMessage = (
    descriptor: MessageDescriptor,
    values?: Record<string, unknown>,
    opts?: unknown,
  ) => base(resolveDescriptor(descriptor), values, opts)
  return { ...intl, formatMessage: formatMessage as IntlShape['formatMessage'] }
}

export function PreviewIntl({
  children,
  locale,
}: {
  children: ReactNode
  locale?: string
}) {
  return (
    <RawIntlProvider value={toPreviewIntl(createServerIntl(locale))}>
      {children}
    </RawIntlProvider>
  )
}
