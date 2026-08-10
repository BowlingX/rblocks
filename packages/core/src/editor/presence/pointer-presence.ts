import type { AwarenessUser } from '#sync/awareness-user.js'

const POINTER_FIELD = 'pointer'

export const POINTER_PUBLISH_INTERVAL_MS = 40

const COORDINATE_LIMIT = 1_000_000

export interface PointerAwarenessState {
  x: number
  y: number
  doc: string
}

export interface PresenceAwarenessState {
  user?: unknown
  pointer?: unknown
  editing?: unknown
}

export interface PresenceAwareness {
  clientID: number
  getLocalState: () => Record<string, unknown> | null
  setLocalState: (state: Record<string, unknown>) => void
  setLocalStateField: (field: string, value: unknown) => void
  getStates: () => Map<number, PresenceAwarenessState>
  on: (event: 'change', handler: () => void) => void
  off: (event: 'change', handler: () => void) => void
}

export interface RemotePointer {
  clientId: number
  name: string
  color: string
  x: number
  y: number
}

export const NO_POINTERS: RemotePointer[] = []

export function isAwarenessUser(value: unknown): value is AwarenessUser {
  if (typeof value !== 'object' || value === null) return false
  const user = value as Record<string, unknown>
  return typeof user['name'] === 'string' && typeof user['color'] === 'string'
}

function isValidCoordinate(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= COORDINATE_LIMIT
  )
}

function isPointerForDoc(
  value: unknown,
  docKey: string,
): value is PointerAwarenessState {
  if (typeof value !== 'object' || value === null) return false
  const pointer = value as Record<string, unknown>
  return (
    isValidCoordinate(pointer['x']) &&
    isValidCoordinate(pointer['y']) &&
    pointer['doc'] === docKey
  )
}

export function computeRemotePointers(
  awareness: PresenceAwareness,
  docKey: string,
) {
  const pointers: RemotePointer[] = []
  for (const [clientId, state] of awareness.getStates()) {
    if (clientId === awareness.clientID) continue
    const { user, pointer } = state
    if (!isAwarenessUser(user)) continue
    if (!isPointerForDoc(pointer, docKey)) continue
    pointers.push({
      clientId,
      name: user.name,
      color: user.color,
      x: pointer.x,
      y: pointer.y,
    })
  }
  if (pointers.length === 0) return NO_POINTERS
  return pointers.toSorted((a, b) => a.clientId - b.clientId)
}

function samePointer(a: RemotePointer, b: RemotePointer) {
  return (
    a.clientId === b.clientId &&
    a.name === b.name &&
    a.color === b.color &&
    a.x === b.x &&
    a.y === b.y
  )
}

export function reuseRemotePointers(
  prev: RemotePointer[],
  next: RemotePointer[],
) {
  const prevById = new Map(prev.map((pointer) => [pointer.clientId, pointer]))
  const merged = next.map((pointer) => {
    const previous = prevById.get(pointer.clientId)
    return previous && samePointer(previous, pointer) ? previous : pointer
  })
  const unchanged =
    merged.length === prev.length &&
    merged.every((pointer, index) => pointer === prev[index])
  return unchanged ? prev : merged
}

export type PointerAwarenessWriter = Pick<
  PresenceAwareness,
  'getLocalState' | 'setLocalState' | 'setLocalStateField'
>

export function publishPointer(
  awareness: PointerAwarenessWriter,
  pointer: PointerAwarenessState | null,
) {
  if (awareness.getLocalState() === null) {
    if (pointer === null) return
    awareness.setLocalState({ [POINTER_FIELD]: pointer })
  } else {
    awareness.setLocalStateField(POINTER_FIELD, pointer)
  }
}
