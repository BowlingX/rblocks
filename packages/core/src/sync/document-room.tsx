'use client'

import {
  type PropsWithChildren,
  use,
  useCallback,
  useEffect,
  useRef,
} from 'react'

import type { NonEmptyObject } from 'type-fest'
import type * as Y from 'yjs'

import { HocuspocusProvider } from '@hocuspocus/provider'
import {
  HocuspocusContext,
  HocuspocusRoom,
  useHocuspocusEvent,
} from '@hocuspocus/provider-react'

import { DocumentSyncStatusBridge } from './document-sync-status-bridge.js'
import { SessionExpiryBridge } from './session-expiry-bridge.js'

type Props = PropsWithChildren<{
  /** Document ID — used as the Hocuspocus room name. */
  id: string
  /** Root Y.Doc opened in the room. */
  document: Y.Doc
}>

type SubdocProps = NonEmptyObject<{ document: Y.Doc }>

const SubdocSync = ({ document }: SubdocProps) => {
  const context = use(HocuspocusContext)

  if (!context)
    throw new Error('SubdocSync must be used within a Hocuspocus component')

  useHocuspocusEvent('synced', () => {
    for (const subdoc of document.getSubdocs()) {
      syncSubdoc(subdoc)
    }
  })

  const subdocProviders = useRef(
    new Map<string, { provider: HocuspocusProvider; doc: Y.Doc }>(),
  )

  const unsyncSubdoc = useCallback((subdoc: Y.Doc) => {
    const entry = subdocProviders.current.get(subdoc.guid)
    if (entry) {
      entry.provider.detach()
      subdocProviders.current.delete(subdoc.guid)
    }
  }, [])

  const syncSubdoc = useCallback(
    (subdoc: Y.Doc) => {
      const existing = subdocProviders.current.get(subdoc.guid)
      if (existing) {
        if (existing.doc === subdoc) {
          return
        }
        existing.provider.detach()
        subdocProviders.current.delete(subdoc.guid)
      }

      const subdocProvider = new HocuspocusProvider({
        websocketProvider: context.websocketProvider,
        name: subdoc.guid,
        document: subdoc,
        sessionAwareness: false,
        onSynced: () => {
          for (const nested of subdoc.getSubdocs()) {
            syncSubdoc(nested)
          }
        },
      })
      subdocProvider.attach()
      subdocProviders.current.set(subdoc.guid, {
        provider: subdocProvider,
        doc: subdoc,
      })

      subdoc.on('subdocs', ({ added, removed }) => {
        for (const nested of added) {
          syncSubdoc(nested)
        }
        for (const nested of removed) {
          unsyncSubdoc(nested)
        }
      })
    },
    [context, unsyncSubdoc],
  )

  useEffect(() => {
    document.on('subdocs', ({ added, removed }) => {
      for (const subdoc of added) {
        syncSubdoc(subdoc)
      }
      for (const subdoc of removed) {
        unsyncSubdoc(subdoc)
      }
    })

    const providers = subdocProviders.current

    return () => {
      for (const entry of providers.values()) {
        entry.provider.detach()
      }
      providers.clear()
    }
  }, [document, syncSubdoc, unsyncSubdoc])

  return null
}

/**
 * Opens a Hocuspocus collaboration room for a specific Y.Doc. Must be rendered
 * inside a `<Hocuspocus>` (websocket provider). Handles subdoc syncing for
 * nested symbol documents.
 */
export function DocumentRoom({ id, document, children }: Props) {
  return (
    <HocuspocusRoom name={id} document={document}>
      <SubdocSync document={document} />
      <DocumentSyncStatusBridge />
      <SessionExpiryBridge />
      {children}
    </HocuspocusRoom>
  )
}
