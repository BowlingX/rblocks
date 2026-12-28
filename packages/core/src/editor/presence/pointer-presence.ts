import { isEqual } from 'es-toolkit'
import * as z from 'zod'

import { parseAwarenessUser } from '#sync/awareness-user.js'
import { ownClients } from '#sync/client-group.js'

import type { PointerAnchor } from './pointer-anchor.js'

const POINTER_FIELD = 'pointer'

export const POINTER_PUBLISH_INTERVAL_MS = 40

const COORDINATE_LIMIT = 1_000_000

export interface PointerAwarenessState extends PointerAnchor {
  doc: string
}

const coordinate = z.number().min(-COORDINATE_LIMIT).max(COORDINATE_LIMIT)

const pointerSchema = z.object({
  frame: coordinate,
  node: z.string().nullable(),
  x: coordinate,
  y: coordinate,
  doc: z.string(),
}) satisfies z.ZodType<PointerAwarenessState>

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

export interface RemotePointer extends PointerAnchor {
  clientId: number
  name: string
  color: string
}

export const NO_POINTERS: RemotePointer[] = []

export function* remoteUserStates(awareness: PresenceAwareness) {
  const isOwn = ownClients(awareness)
  for (const [clientId, state] of awareness.getStates()) {
    if (isOwn(clientId, state)) continue
    const user = parseAwarenessUser(state.user)
    if (user) yield { clientId, state, user }
  }
}

function pointerForDoc(value: unknown, docKey: string) {
  const result = pointerSchema.safeParse(value)
  return result.success && result.data.doc === docKey ? result.data : null
}

export function computeRemotePointers(
  awareness: PresenceAwareness,
  docKey: string,
) {
  const pointers: RemotePointer[] = []
  for (const { clientId, state, user } of remoteUserStates(awareness)) {
    const pointer = pointerForDoc(state.pointer, docKey)
    if (!pointer) continue
    const { doc: _, ...anchor } = pointer
    pointers.push({ clientId, name: user.name, color: user.color, ...anchor })
  }
  if (pointers.length === 0) return NO_POINTERS
  return pointers.toSorted((a, b) => a.clientId - b.clientId)
}

/** `next` with the entries of `prev` that did not change, and `prev` itself when none did. */
export function reuseRemotePointers<T extends { clientId: number }>(
  prev: T[],
  next: T[],
) {
  const prevById = new Map(prev.map((pointer) => [pointer.clientId, pointer]))
  const merged = next.map((pointer) => {
    const previous = prevById.get(pointer.clientId)
    return previous && isEqual(previous, pointer) ? previous : pointer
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
