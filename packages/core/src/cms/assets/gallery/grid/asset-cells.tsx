'use client'

import { type MouseEvent, useCallback, useContext } from 'react'

import { Pencil, Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment as AssetGalleryItemData } from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'
import { formatBytes } from '#ui/format-bytes'
import { IconButton } from '#ui/icon-button'

import { AssetGalleryAssetFragment } from '../operations.js'
import { AssetGridActionsContext } from './asset-grid-actions.js'
import { messages } from './asset-grid.lang.js'
import { AssetThumbnailCell } from './asset-thumbnail-cell.js'

export const itemLabel = (item: AssetGalleryItemData) => item.name || item.slug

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
  const { onEdit, onDelete } = useContext(AssetGridActionsContext)

  const handleEdit = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation()
      onEdit?.(item)
    },
    [onEdit, item],
  )
  const handleDelete = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation()
      onDelete?.(item)
    },
    [onDelete, item],
  )

  return (
    <>
      {onEdit ? (
        <IconButton
          aria-label={intl.formatMessage(messages.edit)}
          onClick={handleEdit}
        >
          <Pencil />
        </IconButton>
      ) : null}
      {onDelete ? (
        <IconButton
          aria-label={intl.formatMessage(messages.delete)}
          onClick={handleDelete}
        >
          <Trash2 />
        </IconButton>
      ) : null}
    </>
  )
}
