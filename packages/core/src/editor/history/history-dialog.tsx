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
  restoreConfirmCopy,
} from '#editor/restore'
import { ErrorCode } from '#errors'
import { useErrorMessage } from '#errors/use-error-message.js'
import { useFailureToast } from '#errors/use-failure-toast.js'
import { Dialog, useConfirmAction } from '#ui/dialog'
import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

import { HistoryDialogView } from './history-dialog-view.js'
import { messages } from './history-dialog.lang.js'

const CONFIRM_COPY = restoreConfirmCopy(
  messages.confirmRestoreTitle,
  messages.confirmRestoreDescription,
)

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

  const restoreConfirmed = useCallback(
    async (row: HistoryEntryRow) => {
      try {
        await restoreContentVersion(row.rowId)
        return () => onOpenChange(false)
      } catch (error) {
        if (hasGraphQLErrorCode(error, ErrorCode.RestoreVariantMissing)) {
          const message = resolveError(error)
          return () => setConflict({ historyId: row.rowId, message })
        }
        failRestore(error)
      }
    },
    [restoreContentVersion, onOpenChange, resolveError, failRestore],
  )
  const confirm = useConfirmAction(CONFIRM_COPY, restoreConfirmed, (row) => ({
    date: intl.formatDate(row.createdAt, DATETIME_DISPLAY_FORMAT),
  }))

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
      onRestore={confirm.request}
    >
      <Dialog.Confirm {...confirm.dialog} />
      <VariantRestoreConflictDialog
        conflict={conflict}
        variantOptions={variantOptions}
        onResolve={onResolveVariant}
        onCancel={onCancelConflict}
      />
    </HistoryDialogView>
  )
}
