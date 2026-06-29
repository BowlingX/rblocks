'use client'

import { useCallback, useState } from 'react'

import { useIntl } from 'react-intl'

import type { PublishOp } from '#cms/publish'

import { useRestoreActions } from '#cms/restore'

import { messages } from './publish-button.lang.js'

export function useRestoreDeleteOp() {
  const intl = useIntl()
  const { restoreDeletedNode } = useRestoreActions()
  const [restoringOpId, setRestoringOpId] = useState<string | null>(null)
  const [restoreError, setRestoreError] = useState<string | null>(null)

  const restore = useCallback(
    async (op: PublishOp) => {
      setRestoringOpId(op.rowId)
      setRestoreError(null)
      try {
        await restoreDeletedNode({ tree: op.tree, nodeId: op.targetId })
      } catch {
        setRestoreError(intl.formatMessage(messages.restoreFailed))
      } finally {
        setRestoringOpId(null)
      }
    },
    [restoreDeletedNode, intl],
  )

  const onRestoreDelete = useCallback(
    (op: PublishOp) => void restore(op),
    [restore],
  )

  return { onRestoreDelete, restoringOpId, restoreError }
}
