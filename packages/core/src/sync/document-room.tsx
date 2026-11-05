'use client'

import {
  type PropsWithChildren,
  use,
  useCallback,
  useEffect,
  useMemo,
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
  HocuspocusRoomContext,
  useHocuspocusEvent,
  useHocuspocusProvider,
} from '@hocuspocus/provider-react'

import { useDeferredDestroy } from '#utils/use-deferred-destroy.js'
import { isUuid } from '#utils/uuid'

import {
  ANONYMOUS_AWARENESS_USER,
  type AwarenessUser,
} from './awareness-user.js'
import { DocumentSyncStatusBridge } from './document-sync-status-bridge.js'
import { MAX_ROOMS_PER_SOCKET } from './room-limit/index.js'
import { SessionRecoveryBridge } from './session-recovery-bridge.js'

type Props = PropsWithChildren<{
  /** Document ID, used as the Hocuspocus room name. Without it no room is open. */
  id: string | null
  /** Root Y.Doc opened in the room. */
  document: Y.Doc | null
  /** Awareness identity published for collaboration carets. */
  user?: AwarenessUser
}>

type SubdocProps = NonEmptyObject<{ document: Y.Doc; roomName: string }>

interface SharedSubdocProvider {
  provider: HocuspocusProvider
  refs: number
}

interface RoomOptions {
  websocketProvider: HocuspocusProviderWebsocket
  name: string
  document: Y.Doc
}

function sessionProvider(options: RoomOptions) {
  return new HocuspocusProvider({ ...options, sessionAwareness: true })
}

function hasRoom(websocket: HocuspocusProviderWebsocket, name: string) {
  const providers = [...websocket.configuration.providerMap.values()]
  return providers.some((provider) => provider.configuration.name === name)
}

class Room {
  private built: HocuspocusProvider | null = null

  constructor(private readonly options: RoomOptions) {}

  get provider() {
    this.built ??= sessionProvider(this.options)
    return this.built
  }

  join() {
    this.provider.sessionId = Math.random().toString(36).slice(2)
    this.provider.attach()
  }

  leave() {
    this.built?.detach()
  }

  destroy() {
    this.built?.destroy()
  }
}

const subdocProvidersByWebsocket = new WeakMap<
  HocuspocusProviderWebsocket,
  Map<string, SharedSubdocProvider>
>()

function acquireSubdocProvider(
  websocket: HocuspocusProviderWebsocket,
  subdoc: Y.Doc,
  roomName: string,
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
      return true
    }
    existing.provider.destroy()
    perWebsocket.delete(subdoc.guid)
  }
  const { providerMap } = websocket.configuration
  const rooms = providerMap.size + (hasRoom(websocket, roomName) ? 0 : 1)
  if (rooms >= MAX_ROOMS_PER_SOCKET) return false

  const provider = sessionProvider({
    websocketProvider: websocket,
    name: subdoc.guid,
    document: subdoc,
  })
  provider.attach()
  perWebsocket.set(subdoc.guid, { provider, refs: 1 })
  return true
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

function useWebsocketProvider() {
  const context = use(HocuspocusContext)
  if (!context)
    throw new Error('DocumentRoom must be used within a Hocuspocus component')
  return context.websocketProvider
}

const SubdocSync = ({ document, roomName }: SubdocProps) => {
  const websocket = useWebsocketProvider()
  const acquired = useRef(new Map<string, Y.Doc>())

  const syncSubdoc = useCallback(
    (subdoc: Y.Doc) => {
      if (subdoc.guid === roomName || !isUuid(subdoc.guid)) return
      if (acquired.current.get(subdoc.guid) === subdoc) return
      if (acquireSubdocProvider(websocket, subdoc, roomName)) {
        acquired.current.set(subdoc.guid, subdoc)
      }
    },
    [websocket, roomName],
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
        if (acquired.current.get(subdoc.guid) !== subdoc) continue
        releaseSubdocProvider(websocket, subdoc.guid)
        acquired.current.delete(subdoc.guid)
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
  }, [document, websocket, syncSubdoc])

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

function useRoom(name: string | null, document: Y.Doc | null) {
  const websocketProvider = useWebsocketProvider()
  const room = useMemo(
    () =>
      name && document ? new Room({ name, document, websocketProvider }) : null,
    [name, document, websocketProvider],
  )
  useEffect(() => {
    if (!room) return
    room.join()
    return () => room.leave()
  }, [room])
  useDeferredDestroy(room)
  return useMemo(() => room && { provider: room.provider }, [room])
}

/**
 * Opens a Hocuspocus collaboration room for a specific Y.Doc. Must be rendered
 * inside a `<Hocuspocus>` (websocket provider). Handles subdoc syncing for
 * nested symbol documents. Without `id` and `document` it renders children
 * outside any room.
 */
export function DocumentRoom({ id, document, user, children }: Props) {
  const room = useRoom(id, document)
  return (
    <HocuspocusRoomContext value={room}>
      {room && (
        <>
          <SubdocSync
            document={room.provider.document}
            roomName={room.provider.configuration.name}
          />
          <DocumentSyncStatusBridge />
          <SessionRecoveryBridge />
          <AwarenessUserBridge user={user ?? ANONYMOUS_AWARENESS_USER} />
        </>
      )}
      {children}
    </HocuspocusRoomContext>
  )
}
