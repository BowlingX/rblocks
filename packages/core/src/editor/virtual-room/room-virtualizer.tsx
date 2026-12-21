'use client'

import { type ReactNode, useEffect, useMemo, useState } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'

import { useDocumentSyncStore } from '#editor/document-sync-store.js'

import type { ScenarioDefinition } from './scenario/actions.js'
import type { ScenarioPlayhead } from './scenario/playhead.js'
import type { VirtualRoomConfig } from './virtual-room.js'

import { createVirtualRoom } from './virtual-room.js'

export interface RoomVirtualizerProps extends VirtualRoomConfig {
  /** Played once per mount; remount (e.g. with a fresh doc) to replay. */
  scenario?: ScenarioDefinition
  /** Scrubs its chapters forwards and backwards instead of playing a `scenario`. */
  playhead?: ScenarioPlayhead
  children: ReactNode
}

/**
 * A fully local Hocuspocus room: virtual participants edit and show presence
 * in the wrapped editor without a server, while the visitor's own edits and
 * undo history stay untouched. One room per page.
 */
export function RoomVirtualizer({
  scenario,
  playhead,
  children,
  ...config
}: RoomVirtualizerProps) {
  const [room] = useState(() => createVirtualRoom(config))

  useEffect(() => {
    room.attach()
    return () => {
      room.scheduleDetach()
    }
  }, [room])

  useEffect(() => {
    if (scenario) room.play(scenario)
  }, [room, scenario])

  useEffect(
    () => (playhead ? room.scrub(playhead) : undefined),
    [room, playhead],
  )

  const documentId = config.doc.documentId
  useEffect(() => {
    useDocumentSyncStore.setState({
      activeDocumentId: documentId,
      activeVariantId: documentId,
      lifecycle: 'ready',
      connectionStatus: 'connected',
      syncStatus: 'synced',
    })
    return () => useDocumentSyncStore.getState().reset()
  }, [documentId])

  const context = useMemo(
    () => ({
      provider: { awareness: room.awareness } as unknown as HocuspocusProvider,
    }),
    [room],
  )

  return (
    <HocuspocusRoomContext value={context}>{children}</HocuspocusRoomContext>
  )
}
