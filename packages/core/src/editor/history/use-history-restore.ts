'use client'

import { useCallback, useMemo, useState } from 'react'

import { useIntl } from 'react-intl'

import { byOrderIndexAsc, useDocumentVariants } from '#cms/document-variants'
import { type HistoryVersionRow, useRestoreActions } from '#cms/restore'
import { hasGraphQLErrorCode } from '#cms/tree-core'
import {
  type VariantOption,
  type VariantRestoreConflict,
  type VariantRestoreResult,
  restoreConfirmCopy,
} from '#editor/restore'
import { ErrorCode } from '#errors'
import { useErrorMessage } from '#errors/use-error-message.js'
import { useFailureToast } from '#errors/use-failure-toast.js'
import { type ConfirmFollowUp, useConfirmAction } from '#ui/dialog'
import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

import { messages } from './history-dialog.lang.js'

const CONFIRM_COPY = restoreConfirmCopy(
  messages.confirmRestoreTitle,
  messages.confirmRestoreDescription,
)

/** The confirm before restoring a published version, naming its date. */
export function useVersionRestoreConfirm(
  restore: (row: HistoryVersionRow) => Promise<ConfirmFollowUp>,
) {
  const intl = useIntl()
  return useConfirmAction(CONFIRM_COPY, restore, (row) => ({
    date: intl.formatDate(row.createdAt, DATETIME_DISPLAY_FORMAT),
  }))
}

const toVariantOptions = (
  variants: ReturnType<typeof useDocumentVariants>['variants'],
): VariantOption[] =>
  variants.toSorted(byOrderIndexAsc).map((variant) => ({
    value: variant.rowId,
    label: variant.displayName,
  }))

/** Confirmed restore of a history entry, with the variant conflict fallback when its variant is gone. */
export function useHistoryRestore(
  documentId: string | null,
  onDone: () => void,
) {
  const { variants } = useDocumentVariants(documentId, null)
  const { restoreContentVersion } = useRestoreActions()
  const resolveError = useErrorMessage()
  const failRestore = useFailureToast(messages.restoreFailed)
  const [conflict, setConflict] = useState<VariantRestoreConflict | null>(null)

  const variantOptions = useMemo(() => toVariantOptions(variants), [variants])

  const restoreConfirmed = useCallback(
    async (row: HistoryVersionRow) => {
      try {
        await restoreContentVersion(row.rowId)
        return onDone
      } catch (error) {
        if (hasGraphQLErrorCode(error, ErrorCode.RestoreVariantMissing)) {
          const message = resolveError(error)
          return () => setConflict({ historyId: row.rowId, message })
        }
        failRestore(error)
      }
    },
    [restoreContentVersion, onDone, resolveError, failRestore],
  )
  const confirm = useVersionRestoreConfirm(restoreConfirmed)

  const onResolveVariant = useCallback(
    async (variantId: string): Promise<VariantRestoreResult> => {
      if (!conflict) return { ok: true }
      try {
        await restoreContentVersion(conflict.historyId, variantId)
        setConflict(null)
        onDone()
        return { ok: true }
      } catch (error) {
        return { ok: false, message: resolveError(error) }
      }
    },
    [conflict, restoreContentVersion, onDone, resolveError],
  )
  const onCancelConflict = useCallback(() => setConflict(null), [])

  return {
    variants,
    request: confirm.request,
    confirmDialog: confirm.dialog,
    conflict,
    variantOptions,
    onResolveVariant,
    onCancelConflict,
  }
}
