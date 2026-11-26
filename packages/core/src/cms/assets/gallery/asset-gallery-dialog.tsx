'use client'

import type { ComponentProps } from 'react'
import { lazy, useMemo } from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { Dialog } from '#ui/dialog'

import type { AssetGalleryPickerConfig } from './gallery-selection.js'

import { messages } from './asset-gallery-dialog.lang.js'
import styles from './asset-gallery-dialog.module.css'

const AssetGalleryDialogContent = lazy(() =>
  import('#cms/assets/gallery/asset-gallery-dialog-content.jsx').then((m) => ({
    default: m.AssetGalleryDialogContent,
  })),
)

export interface AssetGalleryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Keeps the listing live via the asset subscriptions. Disable in
   * environments without a websocket (e.g. stories).
   */
  subscribeToChanges?: boolean
  /** Hides upload, folder actions, edit, delete and drag & drop. Left out, it follows the user's `asset_write` permission. */
  readOnly?: boolean
  /** Turns the gallery into a picker: a row click picks the asset (single) or rows get checkboxes and a confirm bar (multi). The dialog closes itself on confirm or cancel. */
  picker?: AssetGalleryPickerConfig
  /** Focus target when the dialog closes; defaults to the previously focused element. */
  finalFocus?: ComponentProps<typeof Dialog.LazyWindow>['finalFocus']
}

/**
 * Modal asset gallery: browse folders, search, sort and organize assets,
 * upload into the selected folder and edit asset metadata. With `picker` set it
 * becomes a single- or multi-select asset picker. Nested dialogs handle uploads
 * and editing.
 */
export function AssetGalleryDialog({
  open,
  onOpenChange,
  subscribeToChanges = true,
  readOnly,
  picker,
  finalFocus,
}: AssetGalleryDialogProps) {
  const intl = useIntl()

  const contentPicker = useMemo(
    () =>
      picker
        ? {
            ...picker,
            onConfirm: (items: AssetGalleryItemFragment[]) => {
              picker.onConfirm(items)
              onOpenChange(false)
            },
            onCancel: () => onOpenChange(false),
          }
        : undefined,
    [picker, onOpenChange],
  )

  return (
    <Dialog.LazyWindow
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(picker ? messages.pickerTitle : messages.title)}
      size="xl"
      bodyClassName={cx(
        styles['body'],
        picker?.mode === 'multi' && styles['pickerBody'],
      )}
      finalFocus={finalFocus}
    >
      <AssetGalleryDialogContent
        subscribeToChanges={subscribeToChanges}
        readOnly={readOnly}
        picker={contentPicker}
      />
    </Dialog.LazyWindow>
  )
}
