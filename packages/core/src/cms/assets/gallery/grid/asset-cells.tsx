'use client'

import { use, useMemo } from 'react'

import { Link2, Pencil, Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment as AssetGalleryItemData } from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'
import { DataGrid, type RowAction } from '#ui/data-grid'
import { formatBytes } from '#ui/format-bytes'
import {
  DATE_COMPACT_FORMAT,
  DATETIME_DISPLAY_FORMAT,
} from '#utils/format-datetime.js'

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
    <span title={intl.formatDate(asset.createdAt, DATETIME_DISPLAY_FORMAT)}>
      {intl.formatDate(asset.createdAt, DATE_COMPACT_FORMAT)}
    </span>
  )
}

export function ActionsCell({ item }: AssetCellProps) {
  const intl = useIntl()
  const { onEdit, onDelete, onShowUsage } = use(AssetGridActionsContext)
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
      ...(onShowUsage
        ? [
            {
              id: 'usage',
              label: intl.formatMessage(messages.showUsage),
              icon: <Link2 />,
              onSelect: () => onShowUsage(item),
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
    [intl, item, onEdit, onDelete, onShowUsage],
  )
  return <DataGrid.RowActions actions={actions} />
}
