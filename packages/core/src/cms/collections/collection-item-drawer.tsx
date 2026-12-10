'use client'

import { type ReactNode, useCallback, useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { noop } from 'es-toolkit'
import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { SideDrawer, SideDrawerClose } from '#ui/drawer'
import { FormPane } from '#ui/form/form-pane'
import { Panel } from '#ui/panel'
import { Text } from '#ui/text'

import type { CollectionMutations } from './use-collection-mutations.js'
import type { StoredItem } from './use-item-save.js'

import { messages as gridMessages } from './collection-grid.lang.js'
import { CollectionItemEditor } from './collection-item-editor.js'
import { messages } from './collection-item.lang.js'
import { type CollectionRow, toCollectionRow } from './collection-row.js'
import { messages as viewMessages } from './collections-view.lang.js'
import styles from './collections-view.module.css'
import { ItemRestoreConflictDialog } from './item-restore-conflict-dialog.js'
import { ItemRestoreLocationDialog } from './item-restore-location-dialog.js'
import { isLive } from './item-status.js'
import { itemTitle } from './item-title.js'
import { CollectionItemQuery } from './operations.js'
import { useItemRestore } from './use-item-restore.js'

/** The item id of the route that drafts a new item. */
export const NEW_ITEM = 'new'

export interface CollectionItemDrawerProps {
  collection: CollectionSchema
  /** The open item, `NEW_ITEM` for a draft, or null when closed. */
  itemId: string | null
  /** Element the drawer overlaps, at its end edge. */
  container: HTMLElement | null
  mutations: CollectionMutations
  readOnly?: boolean
  onClose: () => void
  /** Shows the item's published versions, reloading the editor after a restore. */
  onHistory?: (item: StoredItem, onRestored: () => void) => void
  /** Asks to delete a deleted item that is not live permanently. */
  onPurge: (items: readonly CollectionRow[]) => void
}

interface ItemPanelProps extends Omit<
  CollectionItemDrawerProps,
  'itemId' | 'container' | 'onClose'
> {
  itemId: string
  title: string
  onSaved: () => void
}

const CLOSE = <SideDrawerClose />

function StatePanel({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <FormPane.Body>
      <Panel.Root>
        <Panel.Header title={title} suffix={CLOSE} />
        <Panel.Body>{children}</Panel.Body>
      </Panel.Root>
    </FormPane.Body>
  )
}

function DeletedItemPanel({
  collection,
  item,
  title,
  mutations,
  readOnly,
  onRestored,
  onPurge,
}: Pick<
  CollectionItemDrawerProps,
  'collection' | 'mutations' | 'readOnly' | 'onPurge'
> & {
  item: CollectionRow
  title: string
  onRestored: () => void
}) {
  const intl = useIntl()
  const { restore, conflictDialog, locationDialog } = useItemRestore(
    collection,
    mutations,
    onRestored,
  )
  const restoreItem = useCallback(() => restore(item), [item, restore])
  const purgeItem = useCallback(() => onPurge([item]), [item, onPurge])
  return (
    <StatePanel title={title}>
      <Alert
        variant="warning"
        title={intl.formatMessage(messages.deletedTitle)}
        action={
          readOnly ? undefined : (
            <div className={styles['deletedActions']}>
              <Button size="sm" variant="secondary" onClick={restoreItem}>
                {intl.formatMessage(messages.restore)}
              </Button>
              {isLive(item) ? null : (
                <Button size="sm" variant="ghost" onClick={purgeItem}>
                  {intl.formatMessage(messages.deletePermanently)}
                </Button>
              )}
            </div>
          )
        }
      >
        {intl.formatMessage(messages.deletedDescription)}
      </Alert>
      <ItemRestoreConflictDialog {...conflictDialog} />
      <ItemRestoreLocationDialog {...locationDialog} />
    </StatePanel>
  )
}

function useOpenHistory(
  item: StoredItem | null,
  onHistory: ItemPanelProps['onHistory'],
  reload: () => Promise<void>,
) {
  const open = useCallback(() => {
    if (item) onHistory?.(item, () => void reload())
  }, [item, onHistory, reload])
  return onHistory ? open : undefined
}

function StoredItemPanel({
  itemId,
  title,
  onHistory,
  onPurge,
  ...editor
}: ItemPanelProps) {
  const intl = useIntl()
  const [reloads, setReloads] = useState(0)
  const { data, loading, refetch } = useQuery(CollectionItemQuery, {
    variables: { rowId: itemId },
    fetchPolicy: 'cache-and-network',
  })
  const stored = data?.collectionItem
  const item = stored ? toCollectionRow(stored) : null
  const reload = useCallback(async () => {
    await refetch()
    setReloads((count) => count + 1)
  }, [refetch])
  const openHistory = useOpenHistory(item, onHistory, reload)

  if (!item && loading) {
    return (
      <FormPane.Body>
        <FormPane.Skeleton suffix={CLOSE} />
      </FormPane.Body>
    )
  }
  if (!item) {
    return (
      <StatePanel title={title}>
        <Text variant="secondary">{intl.formatMessage(messages.notFound)}</Text>
      </StatePanel>
    )
  }
  if (stored?.deletedAt) {
    return (
      <DeletedItemPanel
        collection={editor.collection}
        item={item}
        title={title}
        mutations={editor.mutations}
        readOnly={editor.readOnly}
        onRestored={reload}
        onPurge={onPurge}
      />
    )
  }
  return (
    <CollectionItemEditor
      key={reloads}
      {...editor}
      title={title}
      headerActions={CLOSE}
      onHistory={openHistory}
      item={item}
      onReload={reload}
    />
  )
}

function ItemPanel({ itemId, onHistory, onPurge, ...panel }: ItemPanelProps) {
  if (itemId !== NEW_ITEM) {
    return (
      <StoredItemPanel
        itemId={itemId}
        onHistory={onHistory}
        onPurge={onPurge}
        {...panel}
      />
    )
  }
  return (
    <CollectionItemEditor
      {...panel}
      headerActions={CLOSE}
      item={null}
      onReload={noop}
    />
  )
}

/** The CMS view's detail panel, overlapping the item grid from its end edge. */
export function CollectionItemDrawer({
  itemId,
  container,
  onClose,
  ...panel
}: CollectionItemDrawerProps) {
  const intl = useIntl()
  const [shownId, setShownId] = useState(itemId)
  if (itemId !== null && itemId !== shownId) setShownId(itemId)
  const { data } = useQuery(CollectionItemQuery, {
    variables: { rowId: shownId ?? '' },
    skip: shownId === null || shownId === NEW_ITEM,
    fetchPolicy: 'cache-only',
  })
  const stored = data?.collectionItem
    ? toCollectionRow(data.collectionItem)
    : null
  const title =
    shownId === NEW_ITEM
      ? intl.formatMessage(viewMessages.newItem)
      : (stored && itemTitle(panel.collection, stored)) ||
        intl.formatMessage(gridMessages.untitled)
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) onClose()
    },
    [onClose],
  )
  return (
    <SideDrawer
      open={itemId !== null}
      onOpenChange={handleOpenChange}
      container={container}
      title={title}
      header={false}
      storageKey="blocks:cms:item-width"
    >
      {shownId === null ? null : (
        <ItemPanel
          key={shownId}
          itemId={shownId}
          title={title}
          onSaved={onClose}
          {...panel}
        />
      )}
    </SideDrawer>
  )
}
