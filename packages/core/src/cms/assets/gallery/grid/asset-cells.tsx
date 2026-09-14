'use client'

import { use, useMemo } from 'react'

import { Pencil, Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment as AssetGalleryItemData } from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'
import { DataGrid, type RowAction } from '#ui/data-grid'
import { formatBytes } from '#ui/format-bytes'

import { AssetGalleryAssetFragment } from '../operations.js'
import { AssetGridActionsContext } from './asset-grid-actions.js'
import { messages } from './asset-grid.lang.js'
import { AssetThumbnailCell } from './asset-thumbnail-cell.js'
import { itemLabel } from './rows.js'

interface AssetCellProps {
  item: AssetGalleryItemData
}

export function ThumbnailCell({ item }: AssetCellProps) {
  const asset = useFragment(AssetGalleryAssetFragment, item.asset)
  return <AssetThumbnailCell asset={asset} />
}

export function NameCell({ item }: AssetCellProps) {
  const label = itemLabel(item)
  return <span title={label}>{label}</span>
}

export function TypeCell({ item }: AssetCellProps) {
  const intl = useIntl()
  const asset = useFragment(AssetGalleryAssetFragment, item.asset)
  if (!asset) return null
  const label =
    asset.category === 'image'
      ? intl.formatMessage(messages.typeImage)
      : asset.category === 'video'
        ? intl.formatMessage(messages.typeVideo)
        : intl.formatMessage(messages.typeFile)
  return <span title={asset.contentType}>{label}</span>
}

export function SizeCell({ item }: AssetCellProps) {
  const intl = useIntl()
  const asset = useFragment(AssetGalleryAssetFragment, item.asset)
  if (!asset?.sizeBytes) return null
  return <span>{formatBytes(intl, Number(asset.sizeBytes))}</span>
}

export function CreatedCell({ item }: AssetCellProps) {
  const intl = useIntl()
  const asset = useFragment(AssetGalleryAssetFragment, item.asset)
  if (!asset) return null
  return (
    <span>{intl.formatDate(asset.createdAt, { dateStyle: 'medium' })}</span>
  )
}

export function ActionsCell({ item }: AssetCellProps) {
  const intl = useIntl()
  const { onEdit, onDelete } = use(AssetGridActionsContext)
  const actions = useMemo<RowAction[]>(
    () => [
      ...(onEdit
        ? [
            {
              id: 'edit',
              label: intl.formatMessage(messages.edit),
              icon: <Pencil />,
              onSelect: () => onEdit(item),
            },
          ]
        : []),
      ...(onDelete
        ? [
            {
              id: 'delete',
              label: intl.formatMessage(messages.delete),
              icon: <Trash2 />,
              tone: 'destructive' as const,
              onSelect: () => onDelete(item),
            },
          ]
        : []),
    ],
    [intl, item, onEdit, onDelete],
  )
  return <DataGrid.RowActions actions={actions} />
}
