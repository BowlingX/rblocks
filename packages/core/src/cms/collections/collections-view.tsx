'use client'

import {
  type ComponentPropsWithRef,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import { EmptyState } from '#ui/empty-state'
import { preloadRichTextField } from '#ui/form/json-form/theme/fields/richtext-field/load-richtext-field.js'

import { CollectionItemDrawer, NEW_ITEM } from './collection-item-drawer.js'
import { CollectionItems } from './collection-items.js'
import { CollectionList } from './collection-list.js'
import { CollectionTrash } from './collection-trash.js'
import { messages } from './collections-view.lang.js'
import styles from './collections-view.module.css'
import { removedReferenceLabels } from './delete-rules.js'
import { useItemHistoryDialog } from './item-history-dialog.js'
import { useItemPurgeDialog } from './item-purge-dialog.js'
import { useCollectionMutations } from './use-collection-mutations.js'
import { useCollectionRefresh } from './use-collection-refresh.js'

export interface CollectionsViewProps {
  collections: readonly CollectionSchema[]
  /** The collection on screen. */
  collection: CollectionSchema | null
  /** The item open in the detail panel, `new` for a draft. */
  itemId: string | null
  /** The link to a collection, e.g. a router link. */
  renderCollectionLink: (
    collection: string,
  ) => ReactElement<ComponentPropsWithRef<'a'>>
  /** Opens an item of the current collection, `new` for a draft, or closes the panel with null. */
  onOpenItem: (itemId: string | null) => void
  /** Shows the collection's deleted items. */
  trash: boolean
  onTrashChange: (trash: boolean) => void
}

function ActiveCollection({
  collection,
  collections,
  itemId,
  onOpenItem,
  onListChanged,
  trash,
  onTrashChange,
}: Pick<
  CollectionsViewProps,
  'collections' | 'itemId' | 'onOpenItem' | 'trash' | 'onTrashChange'
> & {
  collection: CollectionSchema
  onListChanged: (collection: string) => void
}) {
  const { can } = useCurrentUserPermissions()
  const readOnly = !can('content_write')
  const mutations = useCollectionMutations(collection, onListChanged)
  const history = useItemHistoryDialog(collection, mutations, readOnly)
  const onHistory = collection.publishable ? history.open : undefined
  const [container, setContainer] = useState<HTMLElement | null>(null)
  const openNew = useCallback(() => onOpenItem(NEW_ITEM), [onOpenItem])
  const close = useCallback(() => onOpenItem(null), [onOpenItem])
  const showTrash = useCallback(() => onTrashChange(true), [onTrashChange])
  const hideTrash = useCallback(() => onTrashChange(false), [onTrashChange])
  const removedFrom = useMemo(
    () => removedReferenceLabels(collections, collection),
    [collections, collection],
  )
  const purge = useItemPurgeDialog(collection, mutations, itemId, close)
  return (
    <>
      {trash ? (
        <CollectionTrash
          collection={collection}
          mutations={mutations}
          readOnly={readOnly}
          activeId={itemId}
          onOpenItem={onOpenItem}
          onPurge={purge.request}
          onExit={hideTrash}
          drawerHostRef={setContainer}
        />
      ) : (
        <CollectionItems
          collection={collection}
          mutations={mutations}
          activeId={itemId}
          readOnly={readOnly}
          onOpenItem={onOpenItem}
          onNewItem={openNew}
          onShowTrash={showTrash}
          drawerHostRef={setContainer}
          removedFrom={removedFrom}
          onHistory={onHistory}
        />
      )}
      <CollectionItemDrawer
        collection={collection}
        itemId={itemId}
        container={container}
        mutations={mutations}
        readOnly={readOnly}
        onClose={close}
        onHistory={onHistory}
        onPurge={purge.request}
      />
      {history.dialog}
      {purge.dialog}
    </>
  )
}

/** The CMS view: collections beside the active one's items, the open item in a drawer; routing stays with the host. */
export function CollectionsView({
  collections,
  collection,
  itemId,
  renderCollectionLink,
  onOpenItem,
  trash,
  onTrashChange,
}: CollectionsViewProps) {
  const intl = useIntl()
  const refreshCollection = useCollectionRefresh()
  useEffect(preloadRichTextField, [])
  return (
    <div className={styles['view']}>
      <CollectionList
        collections={collections}
        active={collection?.name ?? null}
        renderLink={renderCollectionLink}
      />
      {collection ? (
        <ActiveCollection
          key={collection.name}
          collection={collection}
          collections={collections}
          itemId={itemId}
          onOpenItem={onOpenItem}
          onListChanged={refreshCollection}
          trash={trash}
          onTrashChange={onTrashChange}
        />
      ) : (
        <EmptyState title={intl.formatMessage(messages.noCollections)} />
      )}
    </div>
  )
}
