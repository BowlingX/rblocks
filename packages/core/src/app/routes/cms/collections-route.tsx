'use client'

import { useCallback, useMemo } from 'react'

import { Link, Navigate, useNavigate, useParams } from 'react-router'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { CollectionsView } from '#cms/collections'

import { collectionPath } from './cms-path.js'

const renderCollectionLink = (collection: string) => (
  <Link to={collectionPath(collection)} />
)

/** `/cms/collections/:collection?/:itemId?`: the collections view, opening the first collection by default. */
export function CollectionsRoute() {
  const params = useParams()
  const navigate = useNavigate()
  const registry = useWorkspaceConfig().collections
  const collections = useMemo(() => Object.values(registry ?? {}), [registry])
  const collection = params['collection']
    ? (registry?.[params['collection']] ?? null)
    : null
  const name = collection?.name
  const openItem = useCallback(
    (itemId: string | null) =>
      navigate(collectionPath(name, itemId ?? undefined)),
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
    />
  )
}
