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

/** A deleted item whose parent is gone, with the reason. */
export interface ItemRestorePlacing {
  item: StoredItem
  message: string
  /** Data to restore with, when the user already changed it. */
  data?: unknown
}

interface LocationDialogProps {
  collection: CollectionSchema
  placing: ItemRestorePlacing | null
  onResolve: ResolveFn
  onCancel: () => void
}

/** Asks where to restore a tree item whose parent is gone. */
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
  const itemId = placing?.item.rowId
  const location = useMemo<TreeLocationSource | null>(
    () =>
      dataSource && {
        dataSource,
        rootIcon: <ListTree />,
        getNodeIcon: () => collection.icon ?? null,
        isNodeSelectable: (node) =>
          !itemId || !dataSource.getNode(node.id)?.pathIds.includes(itemId),
      },
    [dataSource, collection.icon, itemId],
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
