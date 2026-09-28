'use client'

import { useCallback, use } from 'react'

import { RefreshCw, X } from 'lucide-react'
import { useIntl } from 'react-intl'

import { assetCategoryForMime } from '#cms/assets'
import { formatBytes } from '#ui/format-bytes'
import { TooltipIconButton } from '#ui/icon-button'
import { Progress } from '#ui/progress'
import { Text } from '#ui/text'

import type { GalleryUploadRow } from '../gallery-upload-row.js'

import { AssetCategoryIcon } from '../asset-category-icon.js'
import { AssetGridActionsContext } from './asset-grid-actions.js'
import { messages as gridMessages } from './asset-grid.lang.js'
import styles from './styles.module.css'
import { messages } from './upload-cells.lang.js'

const CANCEL_ICON = <X />
const RETRY_ICON = <RefreshCw />

interface UploadCellProps {
  row: GalleryUploadRow
}

const STATUS_LABELS = {
  queued: messages.statusQueued,
  uploading: messages.statusUploading,
  processing: messages.statusProcessing,
  analyzing: messages.statusAnalyzing,
  ready: messages.statusReady,
  failed: messages.statusFailed,
} as const

export function ThumbnailCell({ row }: UploadCellProps) {
  return (
    <span className={styles['thumb']}>
      {row.previewUrl ? (
        // oxlint-disable-next-line next/no-img-element
        <img alt="" src={row.previewUrl} className={styles['thumbImage']} />
      ) : (
        <AssetCategoryIcon
          category={assetCategoryForMime(row.mimeType)}
          aria-hidden="true"
          className={styles['thumbIcon']}
        />
      )}
    </span>
  )
}

export function NameCell({ row }: UploadCellProps) {
  return <span title={row.name}>{row.name}</span>
}

export function TypeCell({ row }: UploadCellProps) {
  const intl = useIntl()
  const category = assetCategoryForMime(row.mimeType)
  const label =
    category === 'image'
      ? intl.formatMessage(gridMessages.typeImage)
      : category === 'video'
        ? intl.formatMessage(gridMessages.typeVideo)
        : intl.formatMessage(gridMessages.typeFile)
  return <span title={row.mimeType}>{label}</span>
}

export function SizeCell({ row }: UploadCellProps) {
  const intl = useIntl()
  if (row.sizeBytes == null) return null
  return <span>{formatBytes(intl, row.sizeBytes)}</span>
}

function UploadingStatus({ row }: UploadCellProps) {
  const intl = useIntl()
  return (
    <Progress.Root
      value={row.progress}
      aria-label={intl.formatMessage(messages.statusUploading)}
      className={styles['uploadProgress']}
    >
      <Progress.Bar size="sm" />
    </Progress.Root>
  )
}

function IndeterminateStatus({ label }: { label: string }) {
  return (
    <div className={styles['uploadStatus']}>
      <Text variant="secondary" size="sm">
        {label}
      </Text>
      <Progress.Root value={null} aria-label={label}>
        <Progress.Bar size="sm" />
      </Progress.Root>
    </div>
  )
}

function FailedStatus({ row }: UploadCellProps) {
  const intl = useIntl()
  const message = row.errorMessage ?? intl.formatMessage(messages.statusFailed)
  return (
    <span title={message}>
      <Text variant="error" size="sm" truncate>
        {message}
      </Text>
    </span>
  )
}

export function StatusCell({ row }: UploadCellProps) {
  const intl = useIntl()
  switch (row.status) {
    case 'uploading':
      return <UploadingStatus row={row} />
    case 'failed':
      return <FailedStatus row={row} />
    case 'ready':
      return (
        <Text variant="secondary" size="sm">
          {intl.formatMessage(messages.statusReady)}
        </Text>
      )
    default:
      return (
        <IndeterminateStatus
          label={intl.formatMessage(STATUS_LABELS[row.status])}
        />
      )
  }
}

export function ActionsCell({ row }: UploadCellProps) {
  const intl = useIntl()
  const { onCancelUpload, onRetryUpload } = use(AssetGridActionsContext)
  const handleCancel = useCallback(
    () => onCancelUpload?.(row),
    [onCancelUpload, row],
  )
  const handleRetry = useCallback(
    () => onRetryUpload?.(row),
    [onRetryUpload, row],
  )
  const cancellable = row.status === 'queued' || row.status === 'uploading'
  return (
    <>
      {cancellable && onCancelUpload ? (
        <TooltipIconButton
          label={intl.formatMessage(messages.cancelUpload)}
          icon={CANCEL_ICON}
          onClick={handleCancel}
        />
      ) : null}
      {row.status === 'failed' && row.canRetry && onRetryUpload ? (
        <TooltipIconButton
          label={intl.formatMessage(messages.retry)}
          icon={RETRY_ICON}
          onClick={handleRetry}
        />
      ) : null}
    </>
  )
}
