'use client'

import { type ReactNode, useMemo } from 'react'

import type * as Y from 'yjs'

import type { PageDocument } from '#cms/document/create-page-document.js'
import type { SchemaRegistry } from '#cms/document/types.js'

import { type DocumentListRead, useListResolve } from '#app/editor-resolve.js'
import {
  useWorkspaceConfig,
  type WorkspaceConfigValue,
} from '#app/workspace-config.jsx'
import { useReferencesReady } from '#cms/assets/use-references-ready.js'
import {
  type ExternalDataStore,
  createExternalDataStore,
} from '#cms/external-data/store/create-store.js'
import { DocumentRoom } from '#sync/document-room.jsx'
import { useCurrentRoomSynced } from '#sync/use-current-room-synced.js'

import type { DocumentTarget } from './document-target.js'

import { OpenDocumentContext } from './open-document-context.js'
import { useAssetRecordRefresh } from './use-asset-record-refresh.js'
import { useAwarenessUser } from './use-awareness-user.js'
import { useCollectionFieldRefresh } from './use-collection-field-refresh.js'
import { useDocumentFieldRefresh } from './use-document-field-refresh.js'
import { useOwnedPageDocument } from './use-owned-page-document.js'
import { useVariantYdoc } from './use-variant-ydoc.js'

/** Lists on a page read the drafts pinned to the variant being edited; symbols and templates pin none. */
function listReadOf(target: DocumentTarget | null): DocumentListRead {
  return target?.kind === 'document'
    ? { context: { variants: [target.variantId] } }
    : {}
}

function usePageDocument(
  ydoc: Y.Doc | null,
  target: DocumentTarget | null,
  config: WorkspaceConfigValue,
) {
  const resolve = useListResolve(listReadOf(target))
  const doc = useOwnedPageDocument(ydoc, target?.documentId ?? null, config)
  const externalDataStore = useMemo(
    () =>
      doc && resolve
        ? createExternalDataStore({ doc, resolve, previews: config.previews })
        : undefined,
    [doc, resolve, config.previews],
  )
  return { doc, externalDataStore }
}

function useDocumentReady(doc: PageDocument<SchemaRegistry> | null) {
  const synced = useCurrentRoomSynced(doc?.ydoc ?? null)
  return useReferencesReady(synced ? doc : null)
}

interface ExternalDataRefreshProps {
  doc: PageDocument<SchemaRegistry>
  externalDataStore: ExternalDataStore<SchemaRegistry> | undefined
  config: WorkspaceConfigValue
}

function ExternalDataRefresh({
  doc,
  externalDataStore,
  config,
}: ExternalDataRefreshProps) {
  useAssetRecordRefresh(doc, externalDataStore)
  useCollectionFieldRefresh(
    externalDataStore,
    config.collections,
    config.documentTypeRegistry,
  )
  useDocumentFieldRefresh(externalDataStore)
  return null
}

interface OpenDocumentSessionProps {
  ydoc: Y.Doc | null
  target: DocumentTarget | null
  children: ReactNode
}

function OpenDocumentSession({
  ydoc,
  target,
  children,
}: OpenDocumentSessionProps) {
  const config = useWorkspaceConfig()
  const { doc, externalDataStore } = usePageDocument(ydoc, target, config)
  const ready = useDocumentReady(doc)
  const value = useMemo(
    () => ({ target, doc, externalDataStore, ready }),
    [target, doc, externalDataStore, ready],
  )

  return (
    <OpenDocumentContext value={value}>
      {doc && (
        <ExternalDataRefresh
          doc={doc}
          externalDataStore={externalDataStore}
          config={config}
        />
      )}
      {children}
    </OpenDocumentContext>
  )
}

export interface OpenDocumentProps {
  /** Document and variant to open; null opens none. */
  target: DocumentTarget | null
  children: ReactNode
}

/**
 * Opens the target's variant in its collaboration room, publishing the
 * signed-in user's presence, and keeps the page document's external data
 * fresh. Children read it with `useOpenDocument`. Renders inside `Hocuspocus`
 * and `WorkspaceProviders`; needs no router.
 */
export function OpenDocument({ target, children }: OpenDocumentProps) {
  const variantId = target?.variantId ?? null
  const ydoc = useVariantYdoc(variantId)
  const user = useAwarenessUser()

  return (
    <DocumentRoom id={variantId} document={ydoc} user={user}>
      <OpenDocumentSession ydoc={ydoc} target={target}>
        {children}
      </OpenDocumentSession>
    </DocumentRoom>
  )
}
