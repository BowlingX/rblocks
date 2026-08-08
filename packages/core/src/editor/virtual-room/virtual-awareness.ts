import type {
  PresenceAwareness,
  PresenceAwarenessState,
} from '../presence/pointer-presence.js'

type AwarenessState = Record<string, unknown>

export interface AwarenessChange {
  added: number[]
  updated: number[]
  removed: number[]
}

type ChangeHandler = (change: AwarenessChange, origin: unknown) => void

export interface AwarenessClientView {
  clientID: number
  getLocalState: () => AwarenessState | null
  setLocalState: (state: AwarenessState) => void
  setLocalStateField: (field: string, value: unknown) => void
}

export interface VirtualAwareness extends PresenceAwareness {
  setRemoteState: (clientId: number, state: AwarenessState | null) => void
  clientView: (clientId: number) => AwarenessClientView
  destroy: () => void
}

export function createVirtualAwareness(clientID: number): VirtualAwareness {
  const states = new Map<number, AwarenessState>([[clientID, {}]])
  const handlers = new Set<ChangeHandler>()
  let destroyed = false

  const emit = (change: AwarenessChange) => {
    for (const handler of handlers) handler(change, 'virtual')
  }

  const writeState = (clientId: number, state: AwarenessState | null) => {
    if (destroyed) return
    const known = states.has(clientId)
    if (state) states.set(clientId, state)
    else states.delete(clientId)
    emit(
      state
        ? {
            added: known ? [] : [clientId],
            updated: known ? [clientId] : [],
            removed: [],
          }
        : { added: [], updated: [], removed: [clientId] },
    )
  }

  const clientView = (clientId: number): AwarenessClientView => ({
    clientID: clientId,
    getLocalState: () => states.get(clientId) ?? null,
    setLocalState: (state) => {
      writeState(clientId, state)
    },
    setLocalStateField: (field, value) => {
      writeState(clientId, { ...states.get(clientId), [field]: value })
    },
  })

  const local = clientView(clientID)

  return {
    ...local,
    getStates: () => states as Map<number, PresenceAwarenessState>,
    on: (_event, handler) => {
      handlers.add(handler as ChangeHandler)
    },
    off: (_event, handler) => {
      handlers.delete(handler as ChangeHandler)
    },
    setRemoteState: writeState,
    clientView,
    destroy: () => {
      destroyed = true
      states.clear()
      handlers.clear()
    },
  }
}
