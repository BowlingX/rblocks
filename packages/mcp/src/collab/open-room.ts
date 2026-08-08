import type { EditingPresence } from '@rblocks/core/sync/awareness'

import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from '@hocuspocus/provider'
import { createEditingPresence } from '@rblocks/core/sync/awareness'
import { WebSocket as NodeWebSocket } from 'ws'

import type { AgentAwarenessUser } from './awareness.js'

import { ToolError } from '../tools/tool-error.js'
import { bearerWebSocket } from './bearer-websocket.js'

const SYNC_TIMEOUT_MS = 15_000

export class CollabSessionError extends ToolError {}

export interface OpenRoom {
  provider: HocuspocusProvider
  editing: EditingPresence
  close: () => void
}

/** One document's room, and the identity to enter it as. */
export interface RoomTarget {
  /** Websocket URL of the collaboration endpoint. */
  collabUrl: string
  /** Bearer forwarded on the upgrade request; the room authenticates as its user. */
  token: string
  /** Room name — the document VARIANT id, which is the document id only for the baseline. */
  variantId: string
  /** Presence identity, resolved only when a room is really joined — a pooled call never pays for it. */
  user: () => Promise<AgentAwarenessUser>
}

function firstEvent(
  provider: HocuspocusProvider,
  events: string[],
): Promise<string> {
  return new Promise((resolve, reject) => {
    const emitter = provider as unknown as {
      on(name: string, fn: () => void): void
      off(name: string, fn: () => void): void
    }
    const handlers = new Map<string, () => void>()
    const timer = setTimeout(() => {
      cleanup()
      reject(new CollabSessionError('Timed out joining the document room'))
    }, SYNC_TIMEOUT_MS)
    timer.unref?.()

    function cleanup() {
      clearTimeout(timer)
      for (const [name, handler] of handlers) emitter.off(name, handler)
    }
    for (const name of events) {
      const handler = () => {
        cleanup()
        resolve(name)
      }
      handlers.set(name, handler)
      emitter.on(name, handler)
    }
  })
}

/**
 * Waits for the first sync before returning, so the caller gets a document
 * that already holds the server's state, and publishes presence before that
 * too, so editors already in the room see who arrived.
 */
export async function openRoom(target: RoomTarget): Promise<OpenRoom> {
  const Ctor = bearerWebSocket(NodeWebSocket, target.token)
  const socket = new HocuspocusProviderWebsocket({
    url: target.collabUrl,
    WebSocketPolyfill: Ctor as never,
  })
  const provider = new HocuspocusProvider({
    websocketProvider: socket,
    name: target.variantId,
    sessionAwareness: false,
  })
  provider.attach()

  const editing = createEditingPresence(provider.awareness)
  const close = () => {
    editing.dispose()
    provider.awareness?.setLocalState(null)
    provider.destroy()
    socket.destroy()
  }

  try {
    const outcome = await firstEvent(provider, [
      'synced',
      'authenticationFailed',
      'close',
    ])
    if (outcome !== 'synced') {
      throw new CollabSessionError(
        `Could not open document room "${target.variantId}": ${outcome}`,
      )
    }
    provider.awareness?.setLocalState({ user: await target.user() })
    return { provider, editing, close }
  } catch (error) {
    close()
    throw error
  }
}
