'use client'

import { useCallback, useState } from 'react'

import { useIntl } from 'react-intl'

import type { PublishOp } from '#cms/publish'

import { useRestoreActions } from '#cms/restore'
import { restoreConfirmCopy } from '#editor/restore'
import { useConfirmAction } from '#ui/dialog'

import { messages } from './publish-button.lang.js'
import { sourceLabel } from './publish-op-format.js'

const CONFIRM_COPY = restoreConfirmCopy(
  messages.confirmRestoreTitle,
  messages.confirmRestoreDescription,
)

export function useRestoreDeleteOp() {
  const intl = useIntl()
  const { restoreDeletedNode } = useRestoreActions()
  const [restoreError, setRestoreError] = useState<string | null>(null)

  const restore = useCallback(
    async (op: PublishOp) => {
      setRestoreError(null)
      try {
        await restoreDeletedNode({ tree: op.tree, nodeId: op.targetId })
      } catch {
        setRestoreError(intl.formatMessage(messages.restoreFailed))
      }
    },
    [restoreDeletedNode, intl],
  )
  const confirm = useConfirmAction(CONFIRM_COPY, restore, (op) => ({
    name: sourceLabel(op, intl),
  }))

  return {
    onRestoreDelete: confirm.request,
    restoreError,
    confirmDialog: confirm.dialog,
  }
}
