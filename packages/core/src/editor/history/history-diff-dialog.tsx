'use client'

import { lazy, useCallback } from 'react'

import { useIntl } from 'react-intl'

import type { HistoryVersionRow } from '#cms/restore'

import { diffDialogBodyClassName } from '#cms/content-diff'
import { Dialog, useDialogSubject } from '#ui/dialog'

import type { VersionKind } from './history-diff-dialog-content.js'

import { messages } from './history-dialog.lang.js'

const HistoryDiffDialogContent = lazy(() =>
  import('#editor/history/history-diff-dialog-content.jsx').then((m) => ({
    default: m.HistoryDiffDialogContent,
  })),
)

export interface HistoryDiffDialogProps {
  /** The published version to show; `null` keeps the dialog closed. */
  historyId: string | null
  /** Whether `historyId` is a document or a collection item version. */
  kind?: VersionKind
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** What a published version changed against the one before it. */
export function HistoryDiffDialog({
  historyId,
  kind = 'document',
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
        <HistoryDiffDialogContent
          key={historyId}
          historyId={historyId}
          kind={kind}
        />
      ) : null}
    </Dialog.LazyWindow>
  )
}

/** The compare dialog of a version history: `compare(row)` opens it on that version. */
export function useVersionCompare() {
  const { subject, open, show, onOpenChange } = useDialogSubject<string>()
  const compare = useCallback(
    (row: HistoryVersionRow) => show(row.rowId),
    [show],
  )
  return { compare, dialog: { historyId: subject, open, onOpenChange } }
}
