'use client'

import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { ParentLocationContent, type ResolveFn } from '#editor/restore'
import { messages } from '#editor/restore/restore-conflict-dialog.lang.js'
import { FormDialog } from '#ui/form/form-dialog'

import type { StoredItem } from './use-item-save.js'

import { useCollectionLocation } from './use-collection-location.js'

/** A deleted item to restore elsewhere, since its parent is gone, with why. */
export interface ItemRestorePlacing {
  item: StoredItem
  message: string
}

interface LocationDialogProps {
  collection: CollectionSchema
  placing: ItemRestorePlacing | null
  onResolve: ResolveFn
  onCancel: () => void
}

/** Asks where to restore an item of a tree whose parent is gone: below another item, or at the top level. */
export function ItemRestoreLocationDialog({
  collection,
  placing,
  onResolve,
  onCancel,
}: LocationDialogProps) {
  const intl = useIntl()
  const { location, locationError } = useCollectionLocation(
    collection,
    placing === null,
  )
  return (
    <FormDialog
      open={placing !== null}
      label={intl.formatMessage(messages.parentTitle)}
      onClose={onCancel}
    >
      {placing ? (
        <ParentLocationContent
          key={placing.item.rowId}
          message={placing.message}
          location={location}
          locationError={locationError}
          onResolve={onResolve}
          onCancel={onCancel}
        />
      ) : null}
    </FormDialog>
  )
}
