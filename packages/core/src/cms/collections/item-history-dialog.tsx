'use client'

import { useCallback, useEffect } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { History } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { HistoryVersionRow } from '#cms/restore'
import type { RestorePlace } from '#content/collections/client.js'
import type { CollectionSchema } from '#schema/collection.js'

import { HistoryDialogView } from '#editor/history/history-dialog-view.jsx'
import { messages as historyMessages } from '#editor/history/history-dialog.lang.js'
import {
  HistoryDiffDialog,
  useVersionCompare,
} from '#editor/history/history-diff-dialog.jsx'
import { useVersionRestoreConfirm } from '#editor/history/use-history-restore.js'
import { useFailureToast } from '#errors/use-failure-toast.js'
import { itemReference } from '#fields/reference/helpers.js'
import { Dialog, useDialogSubject } from '#ui/dialog'
import { TooltipIconButton } from '#ui/icon-button'
import { useToast } from '#ui/toast'

import type { CollectionRow } from './collection-row.js'
import type { CollectionMutations } from './use-collection-mutations.js'
import type { StoredItem } from './use-item-save.js'

import { messages as collectionMessages } from './collections-view.lang.js'
import { messages } from './item-history.lang.js'
import { ItemRestoreConflictDialog } from './item-restore-conflict-dialog.js'
import { ItemRestoreLocationDialog } from './item-restore-location-dialog.js'
import { CollectionItemHistoryDataQuery } from './operations.js'
import { useItemHistory } from './use-item-history.js'
import { useItemRestoreFlow } from './use-item-restore.js'

type ItemRef = Pick<CollectionRow, 'rowId' | 'revision'>

interface HistorySubject {
  item: ItemRef
  onRestored?: () => void
}

/** `data` below the chosen parent, or at the root. */
function placedData(
  { name, parentField }: CollectionSchema,
  data: unknown,
  place?: RestorePlace,
) {
  if (place === undefined || parentField === undefined) return data
  return {
    ...(data as Record<string, unknown>),
    [parentField]:
      'parentId' in place ? itemReference(name, place.parentId) : null,
  }
}

function useVersionWrite(
  collection: CollectionSchema,
  mutations: CollectionMutations,
) {
  return useCallback(
    (item: StoredItem, data?: unknown, place?: RestorePlace) =>
      mutations.update(
        item.rowId,
        placedData(collection, data ?? item.draftData, place),
        item.revision,
      ),
    [collection, mutations],
  )
}

function useVersionRestore(
  collection: CollectionSchema,
  mutations: CollectionMutations,
  subject: HistorySubject | null,
  close: () => void,
) {
  const client = useApolloClient()
  const intl = useIntl()
  const toast = useToast()
  const fail = useFailureToast(collectionMessages.restoreFailed)
  const onRestored = useCallback(() => {
    toast.add({
      title: intl.formatMessage(messages.versionRestored),
      type: 'success',
    })
    close()
    subject?.onRestored?.()
  }, [toast, intl, close, subject])
  const { tryRestore, conflictDialog, locationDialog } = useItemRestoreFlow(
    collection,
    useVersionWrite(collection, mutations),
    onRestored,
  )
  const restore = useCallback(
    async (row: HistoryVersionRow) => {
      if (!subject) return
      try {
        const { data } = await client.query({
          query: CollectionItemHistoryDataQuery,
          variables: { historyId: row.rowId },
        })
        return await tryRestore({
          ...subject.item,
          draftData: data?.collectionItemHistory?.data,
        })
      } catch (error) {
        fail(error)
      }
    },
    [client, subject, tryRestore, fail],
  )
  return {
    confirm: useVersionRestoreConfirm(restore),
    conflictDialog,
    locationDialog,
  }
}

const HISTORY_ICON = <History />

/** Opens an item's version history from a panel header. */
export function ItemHistoryButton({
  onClick,
  disabled,
}: {
  onClick: () => void
  disabled?: boolean
}) {
  const intl = useIntl()
  return (
    <TooltipIconButton
      variant="ghost"
      size="sm"
      label={intl.formatMessage(historyMessages.title)}
      icon={HISTORY_ICON}
      onClick={onClick}
      disabled={disabled}
    />
  )
}

/** The published versions of a collection item: `open(item)` shows them, with compare and restore into the draft. */
export function useItemHistoryDialog(
  collection: CollectionSchema,
  mutations: CollectionMutations,
  readOnly: boolean,
) {
  const { subject, open, show, close, onOpenChange } =
    useDialogSubject<HistorySubject>()
  const history = useItemHistory(subject?.item.rowId ?? null)
  const { refetch } = history
  useEffect(() => {
    if (open) void refetch()
  }, [open, refetch])
  const restore = useVersionRestore(collection, mutations, subject, close)
  const versions = useVersionCompare()
  const openHistory = useCallback(
    ({ rowId, revision }: ItemRef, onRestored?: () => void) =>
      show({ item: { rowId, revision }, onRestored }),
    [show],
  )
  const dialog = (
    <HistoryDialogView
      open={open}
      onOpenChange={onOpenChange}
      rows={history.rows}
      loading={history.loading}
      loadingMore={history.loadingMore}
      hasNextPage={history.hasNextPage}
      onLoadMore={history.loadMore}
      refresh={history.refresh}
      totalCount={history.totalCount}
      loadedCount={history.rows.length}
      onRestore={readOnly ? undefined : restore.confirm.request}
      onCompare={versions.compare}
    >
      <HistoryDiffDialog {...versions.dialog} kind="item" />
      <Dialog.Confirm {...restore.confirm.dialog} />
      <ItemRestoreConflictDialog {...restore.conflictDialog} />
      <ItemRestoreLocationDialog {...restore.locationDialog} />
    </HistoryDialogView>
  )
  return { open: openHistory, dialog }
}
