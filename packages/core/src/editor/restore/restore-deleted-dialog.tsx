'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { TreeKind } from '#gql/graphql.js'

import { type OrphanedDocumentRow, useOrphanedDocuments } from '#cms/restore'
import {
  type ConfirmCopy,
  Dialog,
  useConfirmAction,
  useKindConfirm,
} from '#ui/dialog'

import { RestoreConflictDialog } from './restore-conflict-dialog.js'
import { RestoreDeletedDialogView } from './restore-deleted-dialog-view.js'
import { messages } from './restore-deleted-dialog.lang.js'
import { isFolder, orphanLabel } from './restore-deleted-format.js'
import { purgeConfirmCopy, restoreConfirmCopy } from './restore-row-action.js'
import { useRestoreConflict } from './use-restore-conflict.js'
import { useTrashPurge } from './use-trash-purge.js'

interface RestoreDeletedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Trees whose deleted items the dialog lists. */
  trees: TreeKind[]
}

const ROW_COPY = {
  restore: restoreConfirmCopy(
    messages.confirmRestoreTitle,
    messages.confirmRestoreDescription,
  ),
  purge: purgeConfirmCopy(
    messages.confirmPurgeTitle,
    messages.confirmPurgeDescription,
  ),
  purgeFolder: purgeConfirmCopy(
    messages.confirmPurgeTitle,
    messages.confirmPurgeFolderDescription,
  ),
} satisfies Record<string, ConfirmCopy>

const EMPTY_COPY = purgeConfirmCopy(
  messages.confirmEmptyTitle,
  messages.confirmEmptyDescription,
)

type RowAction = keyof typeof ROW_COPY

export function RestoreDeletedDialog({
  open,
  onOpenChange,
  trees,
}: RestoreDeletedDialogProps) {
  const { loadMore, ...orphans } = useOrphanedDocuments(trees, !open)
  const intl = useIntl()
  const { restoreConfirmed, conflictDialog } = useRestoreConflict()
  const { purgeNode, emptyAll, canEmpty } = useTrashPurge(trees)

  const run = useCallback(
    (action: RowAction, row: OrphanedDocumentRow) =>
      action === 'restore' ? restoreConfirmed(row) : purgeNode(row),
    [restoreConfirmed, purgeNode],
  )
  const { request, dialog } = useKindConfirm(ROW_COPY, run, (row) => ({
    name: orphanLabel(row, intl.formatMessage(messages.untitled)),
  }))
  const handlers = useMemo(
    () => ({
      onRestore: request('restore'),
      onPurge: (row: OrphanedDocumentRow) =>
        request(isFolder(row) ? 'purgeFolder' : 'purge')(row),
    }),
    [request],
  )
  const emptyConfirm = useConfirmAction<void>(EMPTY_COPY, emptyAll)
  const { request: confirmEmpty } = emptyConfirm
  const requestEmpty = useCallback(() => confirmEmpty(), [confirmEmpty])

  return (
    <RestoreDeletedDialogView
      open={open}
      onOpenChange={onOpenChange}
      {...orphans}
      onLoadMore={loadMore}
      {...handlers}
      onEmptyTrash={canEmpty ? requestEmpty : undefined}
    >
      <Dialog.Confirm {...dialog} />
      <Dialog.Confirm {...emptyConfirm.dialog} />
      <RestoreConflictDialog {...conflictDialog} />
    </RestoreDeletedDialogView>
  )
}
