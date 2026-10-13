'use client'

import { useCallback } from 'react'

import { Upload } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { UsageConfirm, UsageDialog } from '#cms/references'
import { Button } from '#ui/button'
import {
  type ConfirmCopy,
  useConfirmAction,
  useDialogSubject,
} from '#ui/dialog'
import { Text } from '#ui/text'

import type { AssetGalleryPickerConfig } from './gallery-selection.js'
import type {
  ActiveGalleryQuery,
  AssetGalleryViewState,
} from './gallery-state.js'
import type { AssetGalleryUpload } from './gallery-upload-row.js'

import {
  AssetGalleryBrowser,
  type AssetGalleryBrowserProps,
} from './asset-gallery-browser.js'
import styles from './asset-gallery-dialog-content.module.css'
import { messages } from './asset-gallery-dialog.lang.js'
import { AssetGalleryUploadScope } from './asset-gallery-upload-scope.js'
import { AssetEditDialog } from './edit/asset-edit-dialog.js'
import { DEFAULT_GALLERY_SORT } from './gallery-state.js'
import { itemLabel } from './grid/rows.js'
import { useAssetGalleryItems } from './use-asset-gallery-items.js'
import { useAssetGalleryRefresh } from './use-asset-gallery-refresh.js'
import { useAssetGalleryState } from './use-asset-gallery-state.js'
import { useAssetPickerSelection } from './use-asset-picker-selection.js'
import { useDeleteAssetNode } from './use-delete-asset-node.js'
import { useUploadConfig, useUploadSeed } from './use-gallery-upload-setup.js'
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

export interface AssetGalleryDialogContentProps {
  subscribeToChanges?: boolean
  readOnly?: boolean
  /** When set, the gallery is a picker: management is disabled, rows become selectable, and a confirm bar is shown. */
  picker?: AssetGalleryPickerConfig & { onCancel: () => void }
}

function UploadButton({ upload }: { upload?: AssetGalleryUpload }) {
  const intl = useIntl()
  return (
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

interface PickerFooterProps {
  count: number
  max: number | undefined
  onCancel: () => void
  onConfirm: () => void
}

function PickerFooter({ count, max, onCancel, onConfirm }: PickerFooterProps) {
  const intl = useIntl()
  return (
    <div className={styles['pickerFooter']}>
      <Text
        variant="secondary"
        size="sm"
        render={<span />}
        className={styles['pickerCount']}
      >
        {max == null
          ? intl.formatMessage(messages.pickerSelected, { count })
          : intl.formatMessage(messages.pickerSelectedOfMax, { count, max })}
      </Text>
      <Button variant="ghost" size="sm" onClick={onCancel}>
        {intl.formatMessage(messages.pickerCancel)}
      </Button>
      <Button size="sm" onClick={onConfirm} disabled={count === 0}>
        {intl.formatMessage(messages.pickerConfirm, { count })}
      </Button>
    </div>
  )
}

function useLiveGalleryItems(
  state: AssetGalleryViewState,
  subscribeToChanges: boolean,
) {
  const { refetch, ...gallery } = useAssetGalleryItems(state)
  const handleInvalidate = useCallback(() => {
    void refetch()
  }, [refetch])
  useAssetGalleryRefresh({
    skip: !subscribeToChanges,
    onInvalidate: handleInvalidate,
  })
  return gallery
}

function useAssetRowDialogs(activeQuery: ActiveGalleryQuery) {
  const deleteAsset = useDeleteAssetNode(activeQuery)
  const edit = useDialogSubject<AssetGalleryItemFragment>()
  const deleteConfirmed = useCallback(
    (item: AssetGalleryItemFragment) => deleteAsset(item.rowId),
    [deleteAsset],
  )
  const deleteConfirm = useConfirmAction(
    DELETE_COPY,
    deleteConfirmed,
    deleteValues,
  )
  const usage = useDialogSubject<AssetGalleryItemFragment>()
  return { edit, deleteConfirm, usage }
}

interface AssetRowDialogsProps extends ReturnType<typeof useAssetRowDialogs> {
  readOnly: boolean
}

function AssetRowDialogs({
  edit,
  deleteConfirm,
  usage,
  readOnly,
}: AssetRowDialogsProps) {
  return (
    <>
      <AssetEditDialog
        item={edit.subject}
        open={edit.open}
        onOpenChange={edit.onOpenChange}
        readOnly={readOnly}
      />
      <UsageConfirm
        {...deleteConfirm.dialog}
        nodeId={deleteConfirm.subject?.rowId ?? null}
        impact="asset"
      />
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

interface GalleryBrowserPaneProps extends Omit<
  AssetGalleryBrowserProps,
  'upload' | 'toolbarActions' | 'readOnly'
> {
  readOnly: boolean
  subscribeToProcessing: boolean
  onFilesAdded: () => void
}

function GalleryBrowserPane({
  readOnly,
  subscribeToProcessing,
  onFilesAdded,
  ...browserProps
}: GalleryBrowserPaneProps) {
  const { state, items, isSearching } = browserProps
  const uploadConfig = useUploadConfig(readOnly)
  const { getParentId, getSeedOrderIndex } = useUploadSeed(
    state.folderId,
    items,
  )

  const renderBrowser = (upload?: AssetGalleryUpload) => (
    <AssetGalleryBrowser
      {...browserProps}
      readOnly={readOnly}
      upload={upload}
      toolbarActions={readOnly ? null : <UploadButton upload={upload} />}
    />
  )

  if (!uploadConfig || readOnly) return renderBrowser()
  return (
    <AssetGalleryUploadScope
      config={uploadConfig}
      getParentId={getParentId}
      getSeedOrderIndex={getSeedOrderIndex}
      items={items}
      subscribeToProcessing={subscribeToProcessing}
      disabled={isSearching}
      onFilesAdded={onFilesAdded}
    >
      {renderBrowser}
    </AssetGalleryUploadScope>
  )
}

export function AssetGalleryDialogContent({
  subscribeToChanges = true,
  readOnly = false,
  picker,
}: AssetGalleryDialogContentProps) {
  const effectiveReadOnly = readOnly || Boolean(picker)

  const { state, isSearching, selectFolder, setSearch, setSort } =
    useAssetGalleryState(picker?.accept ?? null)
  const { activeQuery, loadMore, ...listing } = useLiveGalleryItems(
    state,
    subscribeToChanges,
  )
  const moveAsset = useMoveAssetToFolder(activeQuery)
  const dialogs = useAssetRowDialogs(activeQuery)
  const { selection, selectedCount, pickSingle, confirmMulti } =
    useAssetPickerSelection(picker, listing.items)
  const resetSort = useCallback(() => setSort(DEFAULT_GALLERY_SORT), [setSort])

  return (
    <>
      <GalleryBrowserPane
        {...listing}
        state={state}
        isSearching={isSearching}
        onSelectFolder={selectFolder}
        onSearchChange={setSearch}
        onSortChange={setSort}
        onLoadMore={loadMore}
        onDropAsset={moveAsset}
        onEditAsset={picker ? undefined : dialogs.edit.show}
        onDeleteAsset={
          effectiveReadOnly ? undefined : dialogs.deleteConfirm.request
        }
        onShowAssetUsage={effectiveReadOnly ? undefined : dialogs.usage.show}
        onActivateAsset={picker ? pickSingle : dialogs.edit.show}
        selection={selection}
        readOnly={effectiveReadOnly}
        subscribeToProcessing={subscribeToChanges}
        onFilesAdded={resetSort}
      />
      {picker?.mode === 'multi' ? (
        <PickerFooter
          count={selectedCount}
          max={picker.maxSelectable}
          onCancel={picker.onCancel}
          onConfirm={confirmMulti}
        />
      ) : null}
      <AssetRowDialogs {...dialogs} readOnly={effectiveReadOnly} />
    </>
  )
}
