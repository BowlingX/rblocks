'use client'

import { useMemo } from 'react'

import { ListTree } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { TreeLocationSource } from '#editor/tree-location'
import type { CollectionSchema } from '#schema/collection.js'

import { ParentLocationContent, type ResolveFn } from '#editor/restore'
import { messages } from '#editor/restore/restore-conflict-dialog.lang.js'
import { FormDialog } from '#ui/form/form-dialog'

import type { StoredItem } from './use-item-save.js'

import { useCollectionTreeSource } from './use-collection-tree-source.js'

const anywhere = () => true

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
  const { dataSource, error } = useCollectionTreeSource(
    collection.name,
    placing === null,
  )
  const location = useMemo<TreeLocationSource | null>(
    () =>
      dataSource && {
        dataSource,
        rootIcon: <ListTree />,
        getNodeIcon: () => collection.icon ?? null,
        isNodeSelectable: anywhere,
      },
    [dataSource, collection.icon],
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
          locationError={error}
          onResolve={onResolve}
          onCancel={onCancel}
        />
      ) : null}
    </FormDialog>
  )
}
