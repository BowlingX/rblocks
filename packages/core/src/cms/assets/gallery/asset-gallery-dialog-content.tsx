'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { Upload } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'
import type { RowSelectionState } from '#ui/data-grid'

import { UsageConfirm, UsageDialog, useUsageConfirm } from '#cms/references'
import { Button } from '#ui/button'
import { type ConfirmCopy, useDialogSubject } from '#ui/dialog'
import { useToast } from '#ui/toast'

import type {
  AssetGalleryPickerConfig,
  AssetGridSelection,
} from './gallery-selection.js'
import type { AssetGalleryUpload } from './gallery-upload-row.js'

import { AssetUploadConfigQuery } from '../upload/operations.js'
import { AssetGalleryBrowser } from './asset-gallery-browser.js'
import styles from './asset-gallery-dialog-content.module.css'
import { messages } from './asset-gallery-dialog.lang.js'
import { AssetGalleryUploadScope } from './asset-gallery-upload-scope.js'
import { AssetEditDialog } from './edit/asset-edit-dialog.js'
import { makeIsSelectable } from './gallery-selection.js'
import { DEFAULT_GALLERY_SORT } from './gallery-state.js'
import { itemLabel } from './grid/rows.js'
import { useAssetGalleryItems } from './use-asset-gallery-items.js'
import { useAssetGalleryRefresh } from './use-asset-gallery-refresh.js'
import { useAssetGalleryState } from './use-asset-gallery-state.js'
import { useDeleteAssetNode } from './use-delete-asset-node.js'
import { useMoveAssetToFolder } from './use-move-asset-to-folder.js'

const DELETE_COPY: ConfirmCopy = {
  title: messages.confirmDeleteTitle,
  description: messages.confirmDeleteDescription,
  action: messages.deleteAsset,
  destructive: true,
}

const deleteValues = (item: AssetGalleryItemFragment) => ({
  name: itemLabel(item),
})

const nodeIdOf = (item: AssetGalleryItemFragment) => item.rowId

export interface AssetGalleryDialogContentProps {
  subscribeToChanges?: boolean
  readOnly?: boolean
  /** When set, the gallery is a picker: management is disabled, rows become selectable, and a confirm bar is shown. */
  picker?: AssetGalleryPickerConfig & { onCancel: () => void }
}

function maxOrderIndex(items: readonly AssetGalleryItemFragment[]) {
  let max: string | null = null
  for (const item of items) {
    if (max === null || item.orderIndex > max) max = item.orderIndex
  }
  return max
}

export function AssetGalleryDialogContent({
  subscribeToChanges = true,
  readOnly = false,
  picker,
}: AssetGalleryDialogContentProps) {
  const intl = useIntl()
  const toast = useToast()

  const effectiveReadOnly = readOnly || Boolean(picker)

  const { state, isSearching, selectFolder, setSearch, setSort } =
    useAssetGalleryState(picker?.accept ?? null)
  const {
    items,
    totalCount,
    loading,
    loadingMore,
    hasNextPage,
    loadMore,
    refetch,
    activeQuery,
  } = useAssetGalleryItems(state)

  const handleInvalidate = useCallback(() => {
    void refetch()
  }, [refetch])
  useAssetGalleryRefresh({
    skip: !subscribeToChanges,
    onInvalidate: handleInvalidate,
  })

  const moveAsset = useMoveAssetToFolder(activeQuery)
  const deleteAsset = useDeleteAssetNode(activeQuery)

  const { data: configData, error: configError } = useQuery(
    AssetUploadConfigQuery,
    { skip: effectiveReadOnly },
  )
  const uploadConfig = configData?.assetUploadConfig

  const configErrorNotified = useRef(false)
  useEffect(() => {
    if (!configError || configErrorNotified.current) return
    configErrorNotified.current = true
    toast.add({
      title: intl.formatMessage(messages.uploadConfigError),
      type: 'error',
    })
  }, [configError, intl, toast])

  const folderIdRef = useRef(state.folderId)
  const seedOrderIndexRef = useRef<string | null>(null)
  const itemsRef = useRef(items)
  useEffect(() => {
    folderIdRef.current = state.folderId
  }, [state.folderId])
  useEffect(() => {
    seedOrderIndexRef.current = maxOrderIndex(items)
    itemsRef.current = items
  }, [items])
  const getParentId = useCallback(() => folderIdRef.current, [])
  const getSeedOrderIndex = useCallback(() => seedOrderIndexRef.current, [])

  const resetSort = useCallback(() => setSort(DEFAULT_GALLERY_SORT), [setSort])

  const [editItem, setEditItem] = useState<AssetGalleryItemFragment | null>(
    null,
  )
  const [editOpen, setEditOpen] = useState(false)
  const openEdit = useCallback((item: AssetGalleryItemFragment) => {
    setEditItem(item)
    setEditOpen(true)
  }, [])

  const deleteConfirmed = useCallback(
    (item: AssetGalleryItemFragment) => deleteAsset(item.rowId),
    [deleteAsset],
  )
  const deleteConfirm = useUsageConfirm(
    DELETE_COPY,
    deleteConfirmed,
    deleteValues,
    { nodeIdOf, impact: 'asset' },
  )
  const usage = useDialogSubject<AssetGalleryItemFragment>()
  const { show: showUsage } = usage

  const pickerMaxSelectable = picker?.maxSelectable
  const pickerDisabledAssetIds = picker?.disabledAssetIds
  const isSelectable = useMemo(
    () => makeIsSelectable(pickerDisabledAssetIds),
    [pickerDisabledAssetIds],
  )

  const [selectedItems, setSelectedItems] = useState<
    AssetGalleryItemFragment[]
  >([])
  const pickSelection = useMemo<RowSelectionState>(() => {
    const map: RowSelectionState = {}
    for (const item of selectedItems) map[item.rowId] = true
    return map
  }, [selectedItems])

  const handlePickSelectionChange = useCallback(
    (next: RowSelectionState) => {
      setSelectedItems((prev) => {
        const byId = new Map(prev.map((item) => [item.rowId, item]))
        for (const item of itemsRef.current) {
          if (next[item.rowId]) byId.set(item.rowId, item)
        }
        const merged = [...byId.values()].filter((item) => next[item.rowId])
        return pickerMaxSelectable != null &&
          merged.length > pickerMaxSelectable
          ? prev
          : merged
      })
    },
    [pickerMaxSelectable],
  )

  const pickerOnConfirm = picker?.onConfirm
  const handlePickSingle = useCallback(
    (item: AssetGalleryItemFragment) => pickerOnConfirm?.([item]),
    [pickerOnConfirm],
  )
  const handleConfirmMulti = useCallback(
    () => pickerOnConfirm?.(selectedItems),
    [pickerOnConfirm, selectedItems],
  )

  const selection = useMemo<AssetGridSelection | undefined>(() => {
    if (!picker) return
    if (picker.mode === 'single') return { mode: 'single', isSelectable }
    const atCap =
      pickerMaxSelectable != null && selectedItems.length >= pickerMaxSelectable
    const isRowSelectable = atCap
      ? (item: AssetGalleryItemFragment) =>
          Boolean(pickSelection[item.rowId]) && (isSelectable?.(item) ?? true)
      : isSelectable
    return {
      mode: 'multi',
      isSelectable: isRowSelectable,
      selectAll: pickerMaxSelectable == null,
      rowSelection: pickSelection,
      onRowSelectionChange: handlePickSelectionChange,
    }
  }, [
    picker,
    isSelectable,
    pickSelection,
    handlePickSelectionChange,
    pickerMaxSelectable,
    selectedItems.length,
  ])

  const activateAsset = picker
    ? picker.mode === 'single'
      ? handlePickSingle
      : undefined
    : openEdit

  const renderBrowser = useCallback(
    (upload?: AssetGalleryUpload) => (
      <AssetGalleryBrowser
        state={state}
        isSearching={isSearching}
        onSelectFolder={selectFolder}
        onSearchChange={setSearch}
        onSortChange={setSort}
        items={items}
        totalCount={totalCount}
        loading={loading}
        loadingMore={loadingMore}
        hasNextPage={hasNextPage}
        onLoadMore={loadMore}
        onDropAsset={moveAsset}
        onEditAsset={picker ? undefined : openEdit}
        onDeleteAsset={effectiveReadOnly ? undefined : deleteConfirm.request}
        onShowAssetUsage={effectiveReadOnly ? undefined : showUsage}
        onActivateAsset={activateAsset}
        selection={selection}
        readOnly={effectiveReadOnly}
        upload={upload}
        toolbarActions={
          effectiveReadOnly ? null : (
            <Button
              variant="secondary"
              size="sm"
              startIcon={<Upload />}
              disabled={!upload || upload.disabled}
              {...(upload?.browseButtonProps ?? { type: 'button' as const })}
            >
              {intl.formatMessage(messages.upload)}
            </Button>
          )
        }
      />
    ),
    [
      state,
      isSearching,
      selectFolder,
      setSearch,
      setSort,
      items,
      totalCount,
      loading,
      loadingMore,
      hasNextPage,
      loadMore,
      moveAsset,
      openEdit,
      picker,
      activateAsset,
      selection,
      effectiveReadOnly,
      deleteConfirm.request,
      showUsage,
      intl,
    ],
  )

  return (
    <>
      {uploadConfig && !effectiveReadOnly ? (
        <AssetGalleryUploadScope
          config={uploadConfig}
          getParentId={getParentId}
          getSeedOrderIndex={getSeedOrderIndex}
          items={items}
          subscribeToProcessing={subscribeToChanges}
          disabled={isSearching}
          onFilesAdded={resetSort}
        >
          {renderBrowser}
        </AssetGalleryUploadScope>
      ) : (
        renderBrowser()
      )}
      {picker?.mode === 'multi' ? (
        <div className={styles['pickerFooter']}>
          <span className={styles['pickerCount']}>
            {pickerMaxSelectable == null
              ? intl.formatMessage(messages.pickerSelected, {
                  count: selectedItems.length,
                })
              : intl.formatMessage(messages.pickerSelectedOfMax, {
                  count: selectedItems.length,
                  max: pickerMaxSelectable,
                })}
          </span>
          <Button variant="ghost" size="sm" onClick={picker.onCancel}>
            {intl.formatMessage(messages.pickerCancel)}
          </Button>
          <Button
            size="sm"
            onClick={handleConfirmMulti}
            disabled={selectedItems.length === 0}
          >
            {intl.formatMessage(messages.pickerConfirm, {
              count: selectedItems.length,
            })}
          </Button>
        </div>
      ) : null}
      <AssetEditDialog
        item={editItem}
        open={editOpen}
        onOpenChange={setEditOpen}
        readOnly={effectiveReadOnly}
      />
      <UsageConfirm {...deleteConfirm.dialog} />
      <UsageDialog
        nodeId={usage.subject?.rowId ?? null}
        variant="assetUsage"
        name={usage.subject ? itemLabel(usage.subject) : ''}
        open={usage.open}
        onOpenChange={usage.onOpenChange}
        onOpenChangeComplete={usage.onOpenChangeComplete}
      />
    </>
  )
}
