'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { TreeKind } from '#gql/graphql.js'

import { type OrphanedDocumentRow, useOrphanedDocuments } from '#cms/restore'
import { type ConfirmCopy, Dialog, useKindConfirm } from '#ui/dialog'

import { useEmptyTrashConfirm } from './empty-trash.js'
import { RestoreConflictDialog } from './restore-conflict-dialog.js'
import { RestoreDeletedDialogView } from './restore-deleted-dialog-view.js'
import { messages } from './restore-deleted-dialog.lang.js'
import { holdsOthers, orphanLabel } from './restore-deleted-format.js'
import { purgeConfirmCopy, restoreConfirmCopy } from './restore-row-action.js'
import { useRestoreConflict } from './use-restore-conflict.js'
import { useTrashPurge } from './use-trash-purge.js'

interface RestoreDeletedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The tree whose deleted items the dialog lists. */
  tree: TreeKind
  /** Offers permanent deletes next to the restores. */
  canPurge: boolean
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

type RowAction = keyof typeof ROW_COPY

export function RestoreDeletedDialog({
  open,
  onOpenChange,
  tree,
  canPurge,
}: RestoreDeletedDialogProps) {
  const { loadMore, ...orphans } = useOrphanedDocuments(tree, !open)
  const intl = useIntl()
  const { restoreConfirmed, conflictDialog } = useRestoreConflict()
  const { purgeNode, emptyAll } = useTrashPurge(tree)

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
      onPurge: canPurge
        ? (row: OrphanedDocumentRow) =>
            request(holdsOthers(tree, row) ? 'purgeFolder' : 'purge')(row)
        : undefined,
    }),
    [request, canPurge, tree],
  )
  const emptyConfirm = useEmptyTrashConfirm(emptyAll)

  return (
    <RestoreDeletedDialogView
      open={open}
      onOpenChange={onOpenChange}
      tree={tree}
      {...orphans}
      onLoadMore={loadMore}
      {...handlers}
      onEmptyTrash={canPurge ? emptyConfirm.request : undefined}
    >
      <Dialog.Confirm {...dialog} />
      <Dialog.Confirm {...emptyConfirm.dialog} />
      <RestoreConflictDialog {...conflictDialog} />
    </RestoreDeletedDialogView>
  )
}
