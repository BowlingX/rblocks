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
  useHocuspocusProvider,
} from '@hocuspocus/provider-react'

import {
  ANONYMOUS_AWARENESS_USER,
  type AwarenessUser,
} from './awareness-user.js'
import { DocumentSyncStatusBridge } from './document-sync-status-bridge.js'
import { SessionExpiryBridge } from './session-expiry-bridge.js'

type Props = PropsWithChildren<{
  /** Document ID — used as the Hocuspocus room name. */
  id: string
  /** Root Y.Doc opened in the room. */
  document: Y.Doc
  /** Awareness identity published for collaboration carets. */
  user?: AwarenessUser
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
    existing.provider.destroy()
    perWebsocket.delete(subdoc.guid)
  }

  if (websocket.configuration.providerMap.has(subdoc.guid)) {
    console.error(
      `SubdocSync: unexpected lingering provider for subdoc "${subdoc.guid}"`,
    )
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
  entry.provider.destroy()
  perWebsocket?.delete(guid)
}

const SubdocSync = ({ document, roomName }: SubdocProps) => {
  const context = use(HocuspocusContext)

  if (!context)
    throw new Error('SubdocSync must be used within a Hocuspocus component')

  const websocket = context.websocketProvider
  const acquired = useRef(new Map<string, Y.Doc>())

  const syncSubdoc = useCallback(
    (subdoc: Y.Doc) => {
      if (subdoc.guid === roomName) return
      if (acquired.current.get(subdoc.guid) === subdoc) return
      acquireSubdocProvider(websocket, subdoc)
      acquired.current.set(subdoc.guid, subdoc)
    },
    [websocket, roomName],
  )

  const unsyncSubdoc = useCallback(
    (subdoc: Y.Doc) => {
      if (acquired.current.get(subdoc.guid) !== subdoc) return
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
      for (const guid of acquiredGuids.keys()) {
        releaseSubdocProvider(websocket, guid)
      }
      acquiredGuids.clear()
    }
  }, [document, websocket, syncSubdoc, unsyncSubdoc])

  return null
}

function publishAwarenessUser(
  provider: HocuspocusProvider,
  user: AwarenessUser,
) {
  const { awareness } = provider
  if (!awareness) return
  if (awareness.getLocalState() === null) {
    awareness.setLocalState({ user })
  } else {
    awareness.setLocalStateField('user', user)
  }
}

function AwarenessUserBridge({ user }: { user: AwarenessUser }) {
  const provider = useHocuspocusProvider()
  useEffect(() => {
    publishAwarenessUser(provider, user)
  }, [provider, user])
  useHocuspocusEvent('connect', () => {
    publishAwarenessUser(provider, user)
  })
  return null
}

/**
 * Opens a Hocuspocus collaboration room for a specific Y.Doc. Must be rendered
 * inside a `<Hocuspocus>` (websocket provider). Handles subdoc syncing for
 * nested symbol documents.
 */
export function DocumentRoom({ id, document, user, children }: Props) {
  return (
    <HocuspocusRoom name={id} document={document}>
      <SubdocSync document={document} roomName={id} />
      <DocumentSyncStatusBridge />
      <SessionExpiryBridge />
      <AwarenessUserBridge user={user ?? ANONYMOUS_AWARENESS_USER} />
      {children}
    </HocuspocusRoom>
  )
}
