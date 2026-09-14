'use client'

import { useCallback, useSyncExternalStore } from 'react'

import { CollaborationWebsocket } from './collaboration-websocket.js'

const UNCLAIMED_TIMEOUT_MS = 5000

interface SharedWebsocket {
  socket: CollaborationWebsocket
  subscribers: number
  destroyTimeout?: ReturnType<typeof setTimeout>
}

const websockets = new Map<string, SharedWebsocket>()

function scheduleDestroy(url: string, entry: SharedWebsocket, delayMs: number) {
  clearTimeout(entry.destroyTimeout)
  entry.destroyTimeout = setTimeout(() => {
    if (entry.subscribers > 0) return
    websockets.delete(url)
    entry.socket.destroy()
  }, delayMs)
}

function sharedWebsocket(url: string) {
  let entry = websockets.get(url)
  if (!entry) {
    entry = { socket: new CollaborationWebsocket({ url }), subscribers: 0 }
    websockets.set(url, entry)
    scheduleDestroy(url, entry, UNCLAIMED_TIMEOUT_MS)
  }
  return entry
}

function retain(url: string) {
  const entry = sharedWebsocket(url)
  clearTimeout(entry.destroyTimeout)
  entry.subscribers += 1
  return () => {
    entry.subscribers -= 1
    if (entry.subscribers === 0) scheduleDestroy(url, entry, 0)
  }
}

/** One websocket per collaboration url, kept across quick remounts and destroyed once no component uses it. */
export function useCollaborationWebsocket(url: string) {
  const subscribe = useCallback(() => retain(url), [url])
  const getSnapshot = useCallback(() => sharedWebsocket(url).socket, [url])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
