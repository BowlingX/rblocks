'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { useIntl } from 'react-intl'

import {
  groupHistoryByVariant,
  type HistoryEntryRow,
  useDocumentHistory,
} from '#cms/restore'
import { VariantRestoreConflictDialog } from '#editor/restore'
import { Dialog } from '#ui/dialog'

import { HistoryDialogView } from './history-dialog-view.js'
import { messages } from './history-dialog.lang.js'
import { HistoryDiffDialog } from './history-diff-dialog.js'
import { useHistoryRestore } from './use-history-restore.js'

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
  const {
    rows,
    loading,
    loadingMore,
    hasNextPage,
    loadMore,
    refetch,
    refresh,
    totalCount,
  } = useDocumentHistory(documentId)
  const close = useCallback(() => onOpenChange(false), [onOpenChange])
  const restore = useHistoryRestore(documentId, close)
  const [compareId, setCompareId] = useState<string | null>(null)
  const [compareOpen, setCompareOpen] = useState(false)
  const compare = useCallback((row: HistoryEntryRow) => {
    setCompareId(row.rowId)
    setCompareOpen(true)
  }, [])

  useEffect(() => {
    if (open && documentId) void refetch()
  }, [open, documentId, refetch])

  const groups = useMemo(
    () =>
      groupHistoryByVariant(
        rows,
        restore.variants,
        intl.formatMessage(messages.deletedVariant),
      ),
    [rows, restore.variants, intl],
  )

  return (
    <HistoryDialogView
      open={open}
      onOpenChange={onOpenChange}
      groups={groups}
      loading={loading}
      loadingMore={loadingMore}
      hasNextPage={hasNextPage}
      onLoadMore={loadMore}
      refresh={refresh}
      totalCount={totalCount}
      loadedCount={rows.length}
      onRestore={restore.request}
      onCompare={compare}
    >
      <HistoryDiffDialog
        historyId={compareId}
        open={compareOpen}
        onOpenChange={setCompareOpen}
      />
      <Dialog.Confirm {...restore.confirmDialog} />
      <VariantRestoreConflictDialog
        conflict={restore.conflict}
        variantOptions={restore.variantOptions}
        onResolve={restore.onResolveVariant}
        onCancel={restore.onCancelConflict}
      />
    </HistoryDialogView>
  )
}
