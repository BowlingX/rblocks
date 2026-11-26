'use client'

import { lazy } from 'react'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'

import type { AssetRecord } from '../asset-records.js'
import type { ImageEditFeatures } from './image-edit-dialog-content.js'
import type { ImageEditValue } from './image-edit-value.js'

import { useAssetGone, useAssetRecord } from '../asset-records-context.js'
import { messages } from './image-edit-dialog.lang.js'
import styles from './styles.module.css'

const ImageEditDialogContent = lazy(() =>
  import('#cms/assets/image-edit/image-edit-dialog-content.jsx').then((m) => ({
    default: m.ImageEditDialogContent,
  })),
)

export interface ImageEditDialogProps extends ImageEditFeatures {
  /** Asset to edit; `null` keeps the dialog closed. */
  assetId: string | null
  value: ImageEditValue
  /** Fires once, on Apply, and only when something actually changed. */
  onApply: (value: ImageEditValue) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Changes per opening, to start the draft fresh without remounting the dialog. */
  session?: string | number
  readOnly?: boolean
}

function intrinsicSizeOf(record: AssetRecord | null | undefined) {
  if (!record) return null
  const { width, height } = record
  return width && height && width > 0 && height > 0 ? { width, height } : null
}

/**
 * Crop, focal point, orientation, alt text, caption, loading priority and
 * metadata overrides for one placement of an image. Takes an id rather than a stored value, because the
 * same dialog serves an asset field, a list entry and a richtext node.
 */
export function ImageEditDialog({
  assetId,
  value,
  onApply,
  open,
  onOpenChange,
  session,
  readOnly,
  ...features
}: ImageEditDialogProps) {
  const intl = useIntl()
  const record = useAssetRecord(assetId)
  const gone = useAssetGone(assetId)
  const intrinsicSize =
    features.imageEdit === false ? null : intrinsicSizeOf(record)
  const editable = assetId !== null && record !== undefined && !gone

  return (
    <Dialog.LazyWindow
      open={open && editable}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.title)}
      banner={
        <Dialog.Banner variant="info">
          {intl.formatMessage(messages.placementNotice)}
        </Dialog.Banner>
      }
      size={intrinsicSize ? 'xl' : 'md'}
      bodyClassName={styles['body']}
    >
      {editable && (
        <ImageEditDialogContent
          key={`${assetId}:${session ?? ''}`}
          assetId={assetId}
          intrinsicSize={intrinsicSize}
          thumbhash={record?.thumbhash}
          version={record?.updatedAt}
          value={value}
          onApply={onApply}
          onOpenChange={onOpenChange}
          readOnly={readOnly}
          {...features}
        />
      )}
    </Dialog.LazyWindow>
  )
}
