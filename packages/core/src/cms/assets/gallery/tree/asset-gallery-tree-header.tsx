'use client'

import { useMemo } from 'react'

import { FolderPlus } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { TreeKind } from '#gql/graphql.js'
import type { TreeDataSource } from '#ui/tree'

import { TrashButton } from '#editor/restore'
import { IconButton } from '#ui/icon-button'
import { Text } from '#ui/text'

import type { CreateAssetFolderResult } from './create-asset-folder-form.js'
import type { GalleryTreeNode } from './use-asset-gallery-tree.js'

import { AssetFolderParentProvider } from './asset-folder-parent-context.js'
import styles from './asset-gallery-tree-header.module.css'
import { messages } from './asset-gallery-tree.lang.js'
import { messages as createFolderMessages } from './create-asset-folder-form.lang.js'
import { CreateAssetFolderPopover } from './create-asset-folder-popover.js'

const ASSET_TREES: TreeKind[] = ['asset']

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
    <div className={styles['treePanelHeader']}>
      <Text variant="secondary" size="sm">
        {intl.formatMessage(messages.folders)}
      </Text>
      {readOnly ? null : (
        <div className={styles['actions']}>
          <TrashButton trees={ASSET_TREES} />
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
              aria-label={intl.formatMessage(createFolderMessages.ariaLabel)}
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
