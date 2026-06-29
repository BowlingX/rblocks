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

import {
  HocuspocusProvider,
  type HocuspocusProviderWebsocket,
} from '@hocuspocus/provider'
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

type SubdocProps = NonEmptyObject<{ document: Y.Doc; roomName: string }>

interface SharedSubdocProvider {
  provider: HocuspocusProvider
  refs: number
}

const subdocProvidersByWebsocket = new WeakMap<
  HocuspocusProviderWebsocket,
  Map<string, SharedSubdocProvider>
>()

function websocketProviderMap(websocket: HocuspocusProviderWebsocket) {
  return (
    websocket as unknown as {
      configuration?: { providerMap?: Map<string, HocuspocusProvider> }
    }
  ).configuration?.providerMap
}

function detachSubdocProvider(
  websocket: HocuspocusProviderWebsocket,
  guid: string,
  provider: HocuspocusProvider,
) {
  try {
    provider.detach()
  } catch {
    websocketProviderMap(websocket)?.delete(guid)
  }
}

function acquireSubdocProvider(
  websocket: HocuspocusProviderWebsocket,
  subdoc: Y.Doc,
) {
  let perWebsocket = subdocProvidersByWebsocket.get(websocket)
  if (!perWebsocket) {
    perWebsocket = new Map()
    subdocProvidersByWebsocket.set(websocket, perWebsocket)
  }

  const existing = perWebsocket.get(subdoc.guid)
  if (existing) {
    if (existing.provider.document === subdoc) {
      existing.refs += 1
      return
    }
    detachSubdocProvider(websocket, subdoc.guid, existing.provider)
    perWebsocket.delete(subdoc.guid)
  }

  const lingering = websocketProviderMap(websocket)?.get(subdoc.guid)
  if (lingering) {
    detachSubdocProvider(websocket, subdoc.guid, lingering)
  }

  const provider = new HocuspocusProvider({
    websocketProvider: websocket,
    name: subdoc.guid,
    document: subdoc,
    sessionAwareness: false,
  })
  provider.attach()
  perWebsocket.set(subdoc.guid, { provider, refs: 1 })
}

function releaseSubdocProvider(
  websocket: HocuspocusProviderWebsocket,
  guid: string,
) {
  const perWebsocket = subdocProvidersByWebsocket.get(websocket)
  const entry = perWebsocket?.get(guid)
  if (!entry) return
  entry.refs -= 1
  if (entry.refs > 0) return
  detachSubdocProvider(websocket, guid, entry.provider)
  perWebsocket?.delete(guid)
}

const SubdocSync = ({ document, roomName }: SubdocProps) => {
  const context = use(HocuspocusContext)

  if (!context)
    throw new Error('SubdocSync must be used within a Hocuspocus component')

  const websocket = context.websocketProvider
  const acquired = useRef(new Set<string>())

  const syncSubdoc = useCallback(
    (subdoc: Y.Doc) => {
      if (subdoc.guid === roomName) return
      if (acquired.current.has(subdoc.guid)) return
      acquireSubdocProvider(websocket, subdoc)
      acquired.current.add(subdoc.guid)
    },
    [websocket, roomName],
  )

  const unsyncSubdoc = useCallback(
    (subdoc: Y.Doc) => {
      if (!acquired.current.has(subdoc.guid)) return
      releaseSubdocProvider(websocket, subdoc.guid)
      acquired.current.delete(subdoc.guid)
    },
    [websocket],
  )

  useHocuspocusEvent('synced', () => {
    for (const subdoc of document.getSubdocs()) {
      syncSubdoc(subdoc)
    }
  })

  useEffect(() => {
    for (const subdoc of document.getSubdocs()) {
      syncSubdoc(subdoc)
    }

    const handler = ({
      added,
      removed,
    }: {
      added: Set<Y.Doc>
      removed: Set<Y.Doc>
    }) => {
      for (const subdoc of removed) {
        unsyncSubdoc(subdoc)
      }
      for (const subdoc of added) {
        syncSubdoc(subdoc)
      }
    }
    document.on('subdocs', handler)

    const acquiredGuids = acquired.current

    return () => {
      document.off('subdocs', handler)
      for (const guid of acquiredGuids) {
        releaseSubdocProvider(websocket, guid)
      }
      acquiredGuids.clear()
    }
  }, [document, websocket, syncSubdoc, unsyncSubdoc])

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
      <SubdocSync document={document} roomName={id} />
      <DocumentSyncStatusBridge />
      <SessionExpiryBridge />
      {children}
    </HocuspocusRoom>
  )
}
