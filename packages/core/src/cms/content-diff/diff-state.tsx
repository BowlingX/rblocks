'use client'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'
import { EmptyState } from '#ui/empty-state'

import { messages } from './content-diff.lang.js'

/** A diff still loading, or the note that its version is gone. */
export function DiffState({ loading }: { loading: boolean }) {
  const intl = useIntl()
  return loading ? (
    <Dialog.Loading />
  ) : (
    <EmptyState title={intl.formatMessage(messages.unavailable)} />
  )
}
