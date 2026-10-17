'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import {
  restoreConfirmCopy,
  type RestoreTarget,
  useRestoreConflict,
} from '#editor/restore'
import { useConfirmAction } from '#ui/dialog'

import { messages } from './publish-button.lang.js'
import { sourceLabel, type TreeDeleteOp } from './publish-op-format.js'

const CONFIRM_COPY = restoreConfirmCopy(
  messages.confirmRestoreTitle,
  messages.confirmRestoreDescription,
)

const restoreTargetOf = (op: TreeDeleteOp): RestoreTarget => ({
  tree: op.tree,
  nodeId: op.targetId,
  nodeType:
    op.__typename === 'PublishOperationDelete'
      ? (op.deletedNode?.nodeType ?? null)
      : null,
})

/** Restores a node a pending delete removed, asking for a location, slug or name when the restore needs one. */
export function useRestoreDeleteOp() {
  const intl = useIntl()
  const { restoreConfirmed, conflictDialog } = useRestoreConflict()
  const restore = useCallback(
    (op: TreeDeleteOp) => restoreConfirmed(restoreTargetOf(op)),
    [restoreConfirmed],
  )
  const confirm = useConfirmAction(CONFIRM_COPY, restore, (op) => ({
    name: sourceLabel(op, intl),
  }))

  return {
    onRestoreDelete: confirm.request,
    confirmDialog: confirm.dialog,
    conflictDialog,
  }
}
