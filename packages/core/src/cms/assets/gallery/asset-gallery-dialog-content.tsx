'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { Upload } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { Button } from '#ui/button'
import { useToast } from '#ui/toast'

import type { AssetGalleryUpload } from './gallery-upload-row.js'

import { AssetUploadConfigQuery } from '../upload/operations.js'
import { AssetGalleryBrowser } from './asset-gallery-browser.js'
import { messages } from './asset-gallery-dialog.lang.js'
import { AssetGalleryUploadScope } from './asset-gallery-upload-scope.js'
import { AssetEditDialog } from './edit/asset-edit-dialog.js'
import { buildGalleryVariables, DEFAULT_GALLERY_SORT } from './gallery-state.js'
import { useAssetGalleryItems } from './use-asset-gallery-items.js'
import { useAssetGalleryRefresh } from './use-asset-gallery-refresh.js'
import { useAssetGalleryState } from './use-asset-gallery-state.js'
import { useDeleteAssetNode } from './use-delete-asset-node.js'
import { useMoveAssetToFolder } from './use-move-asset-to-folder.js'

export interface AssetGalleryDialogContentProps {
  subscribeToChanges?: boolean
  readOnly?: boolean
}

function maxOrderIndex(
  items: readonly AssetGalleryItemFragment[],
): string | null {
  let max: string | null = null
  for (const item of items) {
    if (max === null || item.orderIndex > max) max = item.orderIndex
  }
  return max
}

export function AssetGalleryDialogContent({
  subscribeToChanges = true,
  readOnly = false,
}: AssetGalleryDialogContentProps) {
  const intl = useIntl()
  const toast = useToast()

  const { state, isSearching, selectFolder, setSearch, setSort } =
    useAssetGalleryState()
  const {
    items,
    totalCount,
    loading,
    loadingMore,
    hasNextPage,
    loadMore,
    refetch,
  } = useAssetGalleryItems(state)

  const handleInvalidate = useCallback(() => {
    void refetch()
  }, [refetch])
  useAssetGalleryRefresh({
    skip: !subscribeToChanges,
    onInvalidate: handleInvalidate,
  })

  const variables = useMemo(() => buildGalleryVariables(state), [state])
  const moveAsset = useMoveAssetToFolder(variables)
  const deleteAsset = useDeleteAssetNode(variables)

  const { data: configData, error: configError } = useQuery(
    AssetUploadConfigQuery,
    { skip: readOnly },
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
  useEffect(() => {
    folderIdRef.current = state.folderId
  }, [state.folderId])
  useEffect(() => {
    seedOrderIndexRef.current = maxOrderIndex(items)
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

  const handleDeleteAsset = useCallback(
    (item: AssetGalleryItemFragment) => deleteAsset(item.rowId),
    [deleteAsset],
  )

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
        onEditAsset={openEdit}
        onDeleteAsset={readOnly ? undefined : handleDeleteAsset}
        onActivateAsset={openEdit}
        readOnly={readOnly}
        upload={upload}
        toolbarActions={
          readOnly ? null : (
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
      readOnly,
      handleDeleteAsset,
      intl,
    ],
  )

  return (
    <>
      {uploadConfig && !readOnly ? (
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
      <AssetEditDialog
        item={editItem}
        open={editOpen}
        onOpenChange={setEditOpen}
        readOnly={readOnly}
      />
    </>
  )
}
