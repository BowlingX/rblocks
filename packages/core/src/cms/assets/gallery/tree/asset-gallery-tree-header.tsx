'use client'

import { useMemo } from 'react'

import { FolderPlus } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { TreeDataSource } from '#ui/tree'

import { folderMessages } from '#editor/create-node'
import { TrashButton } from '#editor/restore'
import { IconButton } from '#ui/icon-button'
import { inlineRow } from '#ui/shared/inline-row.js'
import { Text } from '#ui/text'

import type { GalleryTreeNode } from './use-asset-gallery-tree.js'

import { AssetFolderParentProvider } from './asset-folder-parent-context.js'
import styles from './asset-gallery-tree-header.module.css'
import { messages } from './asset-gallery-tree.lang.js'
import {
  type CreateAssetFolderResult,
  CreateAssetFolderPopover,
} from './create-asset-folder-form.js'

interface AssetGalleryTreeHeaderProps {
  dataSource: TreeDataSource<GalleryTreeNode> | null | undefined
  getNodeLabel: (node: GalleryTreeNode) => string
  /** Preselected parent for the create-folder popover's location field. */
  selectedFolderId: string | null
  onFolderCreated: (result: CreateAssetFolderResult) => void
  readOnly: boolean
}

export function AssetGalleryTreeHeader({
  dataSource,
  getNodeLabel,
  selectedFolderId,
  onFolderCreated,
  readOnly,
}: AssetGalleryTreeHeaderProps) {
  const intl = useIntl()

  const parentSelectContext = useMemo(
    () => (dataSource ? { source: dataSource, getNodeLabel } : null),
    [dataSource, getNodeLabel],
  )

  return (
    <div className={inlineRow({ spread: true })}>
      <Text variant="secondary" size="sm">
        {intl.formatMessage(messages.folders)}
      </Text>
      {readOnly ? null : (
        <div className={styles['actions']}>
          <TrashButton tree="asset" canPurge />
          {parentSelectContext ? (
            <AssetFolderParentProvider value={parentSelectContext}>
              <CreateAssetFolderPopover
                parentId={selectedFolderId}
                onCreated={onFolderCreated}
              />
            </AssetFolderParentProvider>
          ) : (
            <IconButton
              size="sm"
              aria-label={intl.formatMessage(folderMessages.ariaLabel)}
              disabled
            >
              <FolderPlus />
            </IconButton>
          )}
        </div>
      )}
    </div>
  )
}
