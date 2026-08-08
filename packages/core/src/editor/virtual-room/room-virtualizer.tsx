'use client'

import { type ReactNode, useEffect, useMemo, useState } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'

import type { ScenarioDefinition } from './scenario/actions.js'
import type { VirtualRoomConfig } from './virtual-room.js'

import { createVirtualRoom } from './virtual-room.js'

export interface RoomVirtualizerProps extends VirtualRoomConfig {
  /** Played once per mount; remount (e.g. with a fresh doc) to replay. */
  scenario?: ScenarioDefinition
  children: ReactNode
}

/**
 * A fully local Hocuspocus room: virtual participants edit and show presence
 * in the wrapped editor without a server, while the visitor's own edits and
 * undo history stay untouched. One room per page.
 */
export function RoomVirtualizer({
  scenario,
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

  const context = useMemo(
    () => ({
      provider: { awareness: room.awareness } as unknown as HocuspocusProvider,
    }),
    [room],
  )

  return (
    <HocuspocusRoomContext.Provider value={context}>
      {children}
    </HocuspocusRoomContext.Provider>
  )
}
