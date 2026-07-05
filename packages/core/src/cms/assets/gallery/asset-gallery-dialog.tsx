'use client'

import { lazy } from 'react'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'

import { messages } from './asset-gallery-dialog.lang.js'
import styles from './styles.module.css'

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
  /** Hides all management affordances (upload, folder actions, edit, delete, drag & drop). */
  readOnly?: boolean
}

/**
 * Modal asset gallery: browse folders, search, sort and organize assets,
 * upload into the selected folder and edit asset metadata. Nested dialogs
 * handle uploads and editing.
 */
export function AssetGalleryDialog({
  open,
  onOpenChange,
  subscribeToChanges = true,
  readOnly = false,
}: AssetGalleryDialogProps) {
  const intl = useIntl()

  return (
    <Dialog.LazyWindow
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.title)}
      size="xl"
      bodyClassName={styles['body']}
    >
      <AssetGalleryDialogContent
        subscribeToChanges={subscribeToChanges}
        readOnly={readOnly}
      />
    </Dialog.LazyWindow>
  )
}
