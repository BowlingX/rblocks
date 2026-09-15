'use client'

import { lazy } from 'react'

import { useIntl } from 'react-intl'

import { diffDialogBodyClassName } from '#cms/content-diff'
import { Dialog } from '#ui/dialog'

import { messages } from './history-dialog.lang.js'

const HistoryDiffDialogContent = lazy(() =>
  import('#editor/history/history-diff-dialog-content.jsx').then((m) => ({
    default: m.HistoryDiffDialogContent,
  })),
)

export interface HistoryDiffDialogProps {
  /** The published version to show; `null` keeps the dialog closed. */
  historyId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** What a published version changed against the one before it. */
export function HistoryDiffDialog({
  historyId,
  open,
  onOpenChange,
}: HistoryDiffDialogProps) {
  const intl = useIntl()
  return (
    <Dialog.LazyWindow
      open={open && historyId !== null}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.diffTitle)}
      size="xl"
      bodyClassName={diffDialogBodyClassName}
    >
      {historyId ? (
        <HistoryDiffDialogContent key={historyId} historyId={historyId} />
      ) : null}
    </Dialog.LazyWindow>
  )
}
