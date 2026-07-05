'use client'

import { lazy } from 'react'

import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { Dialog } from '#ui/dialog'

import { messages } from './asset-edit-dialog.lang.js'
import styles from './styles.module.css'

const AssetEditDialogContent = lazy(() =>
  import('#cms/assets/gallery/edit/asset-edit-dialog-content.jsx').then(
    (m) => ({ default: m.AssetEditDialogContent }),
  ),
)

export interface AssetEditDialogProps {
  /** The gallery row to edit; `null` keeps the dialog closed. */
  item: AssetGalleryItemFragment | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Renders the metadata form read-only (missing `asset_write` permission). */
  readOnly?: boolean
}

/** Nested dialog for a single asset: image, info and settings tabs. */
export function AssetEditDialog({
  item,
  open,
  onOpenChange,
  readOnly,
}: AssetEditDialogProps) {
  const intl = useIntl()

  return (
    <Dialog.LazyWindow
      open={open && item !== null}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.title)}
      size="lg"
      bodyClassName={styles['tabbedDialogBody']}
    >
      {item && (
        <AssetEditDialogContent
          key={item.rowId}
          item={item}
          readOnly={readOnly}
        />
      )}
    </Dialog.LazyWindow>
  )
}
