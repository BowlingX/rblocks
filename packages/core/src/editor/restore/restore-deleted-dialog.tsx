'use client'

import { useIntl } from 'react-intl'

import type { TreeKind } from '#gql/graphql.js'

import { useOrphanedDocuments } from '#cms/restore'
import { Dialog, useConfirmAction } from '#ui/dialog'

import { RestoreConflictDialog } from './restore-conflict-dialog.js'
import { RestoreDeletedDialogView } from './restore-deleted-dialog-view.js'
import { messages } from './restore-deleted-dialog.lang.js'
import { orphanLabel } from './restore-deleted-format.js'
import { restoreConfirmCopy } from './restore-row-action.js'
import { useRestoreConflict } from './use-restore-conflict.js'

interface RestoreDeletedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Trees whose deleted items the dialog lists. */
  trees: TreeKind[]
}

const CONFIRM_COPY = restoreConfirmCopy(
  messages.confirmRestoreTitle,
  messages.confirmRestoreDescription,
)

export function RestoreDeletedDialog({
  open,
  onOpenChange,
  trees,
}: RestoreDeletedDialogProps) {
  const { loadMore, ...orphans } = useOrphanedDocuments(trees, !open)
  const intl = useIntl()
  const { restoreConfirmed, conflictDialog } = useRestoreConflict()
  const confirm = useConfirmAction(CONFIRM_COPY, restoreConfirmed, (row) => ({
    name: orphanLabel(row, intl.formatMessage(messages.untitled)),
  }))

  return (
    <RestoreDeletedDialogView
      open={open}
      onOpenChange={onOpenChange}
      {...orphans}
      onLoadMore={loadMore}
      onRestore={confirm.request}
    >
      <Dialog.Confirm {...confirm.dialog} />
      <RestoreConflictDialog {...conflictDialog} />
    </RestoreDeletedDialogView>
  )
}
