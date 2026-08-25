'use client'

import { lazy } from 'react'

import { useIntl } from 'react-intl'

import type { PixelSize } from '#ui/image-editor'

import { Dialog } from '#ui/dialog'

import type { ImageEditValue } from './image-edit-value.js'

import { messages } from './image-edit-dialog.lang.js'
import styles from './styles.module.css'

const ImageEditDialogContent = lazy(() =>
  import('#cms/assets/image-edit/image-edit-dialog-content.jsx').then((m) => ({
    default: m.ImageEditDialogContent,
  })),
)

export interface ImageEditDialogProps {
  /** Asset to edit; `null` keeps the dialog closed. */
  assetId: string | null
  /** Intrinsic source size from the caller's snapshot; `null` keeps it closed. */
  intrinsicSize: PixelSize | null
  /** ThumbHash from the caller's snapshot, shown while the preview loads. */
  thumbhash?: string | null
  value: ImageEditValue
  /** Fires once, on Apply, and only when something actually changed. */
  onApply: (value: ImageEditValue) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Changes per opening, to start the draft fresh without remounting the dialog. */
  session?: string | number
  readOnly?: boolean
}

/**
 * Crop, focal point, orientation, alt text and loading priority for one
 * placement of an image. Takes an id rather than a stored value, because the
 * same dialog serves an asset field, a list entry and a richtext node.
 */
export function ImageEditDialog({
  assetId,
  intrinsicSize,
  thumbhash,
  value,
  onApply,
  open,
  onOpenChange,
  session,
  readOnly,
}: ImageEditDialogProps) {
  const intl = useIntl()

  return (
    <Dialog.LazyWindow
      open={open && assetId !== null && intrinsicSize !== null}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.title)}
      size="xl"
      bodyClassName={styles['body']}
    >
      {assetId && intrinsicSize && (
        <ImageEditDialogContent
          key={`${assetId}:${session ?? ''}`}
          assetId={assetId}
          intrinsicSize={intrinsicSize}
          thumbhash={thumbhash}
          value={value}
          onApply={onApply}
          onOpenChange={onOpenChange}
          readOnly={readOnly}
        />
      )}
    </Dialog.LazyWindow>
  )
}
