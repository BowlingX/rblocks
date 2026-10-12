'use client'

import { useCallback, useMemo } from 'react'

import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { CollectionsView } from '#cms/collections'

import { collectionPath } from './cms-path.js'

const renderCollectionLink = (collection: string) => (
  <Link to={collectionPath(collection)} />
)

const TRASH = 'trash'

/** `/cms/collections/:collection?/:itemId?`, `?trash` for deleted items: the collections view, opening the first collection by default. */
export function CollectionsRoute() {
  const params = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const trash = searchParams.has(TRASH)
  const registry = useWorkspaceConfig().collections
  const collections = useMemo(() => Object.values(registry ?? {}), [registry])
  const collection = params['collection']
    ? (registry?.[params['collection']] ?? null)
    : null
  const name = collection?.name
  const openItem = useCallback(
    (itemId: string | null) =>
      navigate({
        pathname: collectionPath(name, itemId ?? undefined),
        search: trash ? `?${TRASH}` : '',
      }),
    [navigate, name, trash],
  )
  const changeTrash = useCallback(
    (next: boolean) =>
      navigate({
        pathname: collectionPath(name),
        search: next ? `?${TRASH}` : '',
      }),
    [navigate, name],
  )
  const [first] = collections
  if (!collection && first) {
    return <Navigate to={collectionPath(first.name)} replace />
  }
  return (
    <CollectionsView
      collections={collections}
      collection={collection}
      itemId={params['itemId'] ?? null}
      renderCollectionLink={renderCollectionLink}
      onOpenItem={openItem}
      trash={trash}
      onTrashChange={changeTrash}
    />
  )
}
