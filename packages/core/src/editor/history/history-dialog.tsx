'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { useIntl } from 'react-intl'

import { byOrderIndexAsc, useDocumentVariants } from '#cms/document-variants'
import {
  groupHistoryByVariant,
  type HistoryEntryRow,
  useDocumentHistory,
  useRestoreActions,
} from '#cms/restore'
import { hasGraphQLErrorCode } from '#cms/tree-core'
import {
  type VariantOption,
  type VariantRestoreConflict,
  type VariantRestoreResult,
  VariantRestoreConflictDialog,
} from '#editor/restore'
import { ErrorCode } from '#errors'
import { useErrorMessage } from '#errors/use-error-message.js'
import { useFailureToast } from '#errors/use-failure-toast.js'

import { HistoryDialogView } from './history-dialog-view.js'
import { messages } from './history-dialog.lang.js'

interface HistoryDialogProps {
  documentId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function HistoryDialog({
  documentId,
  open,
  onOpenChange,
}: HistoryDialogProps) {
  const intl = useIntl()
  const { rows, loading, loadingMore, hasNextPage, loadMore, refetch } =
    useDocumentHistory(documentId)
  const { variants } = useDocumentVariants(documentId, null)
  const { restoreContentVersion } = useRestoreActions()
  const resolveError = useErrorMessage()
  const failRestore = useFailureToast(messages.restoreFailed)
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [conflict, setConflict] = useState<VariantRestoreConflict | null>(null)

  useEffect(() => {
    if (open && documentId) void refetch()
  }, [open, documentId, refetch])

  const groups = useMemo(
    () =>
      groupHistoryByVariant(
        rows,
        variants,
        intl.formatMessage(messages.deletedVariant),
      ),
    [rows, variants, intl],
  )

  const variantOptions = useMemo<VariantOption[]>(
    () =>
      [...variants].toSorted(byOrderIndexAsc).map((variant) => ({
        value: variant.rowId,
        label: variant.displayName,
      })),
    [variants],
  )

  const onRestore = useCallback(
    (row: HistoryEntryRow) => {
      void (async () => {
        setRestoringId(row.rowId)
        try {
          await restoreContentVersion(row.rowId)
          onOpenChange(false)
        } catch (error) {
          if (hasGraphQLErrorCode(error, ErrorCode.RestoreVariantMissing)) {
            setConflict({ historyId: row.rowId, message: resolveError(error) })
          } else {
            failRestore(error)
          }
        } finally {
          setRestoringId(null)
        }
      })()
    },
    [restoreContentVersion, onOpenChange, resolveError, failRestore],
  )

  const onResolveVariant = useCallback(
    async (variantId: string): Promise<VariantRestoreResult> => {
      if (!conflict) return { ok: true }
      try {
        await restoreContentVersion(conflict.historyId, variantId)
        setConflict(null)
        onOpenChange(false)
        return { ok: true }
      } catch (error) {
        return { ok: false, message: resolveError(error) }
      }
    },
    [conflict, restoreContentVersion, onOpenChange, resolveError],
  )

  const onCancelConflict = useCallback(() => setConflict(null), [])

  return (
    <HistoryDialogView
      open={open}
      onOpenChange={onOpenChange}
      groups={groups}
      loading={loading}
      loadingMore={loadingMore}
      hasNextPage={hasNextPage}
      onLoadMore={loadMore}
      restoringId={restoringId}
      onRestore={onRestore}
    >
      <VariantRestoreConflictDialog
        conflict={conflict}
        variantOptions={variantOptions}
        onResolve={onResolveVariant}
        onCancel={onCancelConflict}
      />
    </HistoryDialogView>
  )
}
