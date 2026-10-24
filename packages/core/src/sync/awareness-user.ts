import { formatHex } from 'culori'
import * as z from 'zod'

import { uuidSchema } from '#utils/uuid'

export interface AwarenessUser {
  name: string
  color: string
  /** `agent` acts for the person `name`; `machine` is the OAuth machine client `name`. Absent for a person. */
  kind?: 'agent' | 'machine'
  /** Display name of the OAuth client an agent connected through; never set for `machine`. */
  via?: string
  /** Profile picture id; receivers show it from their own avatar route. */
  avatar?: string
}

/** Upper bound on a peer's `name`; account names never come close, so a longer one is dropped unread. */
export const MAX_AWARENESS_NAME_LENGTH = 256

/**
 * Upper bound on `via` as rendered. Client names come from open dynamic
 * registration, so they are attacker-chosen; capping at the one place the wire
 * value is read keeps every render site safe.
 */
export const MAX_VIA_LENGTH = 48

const AWARENESS_COLOR = /^#[0-9a-f]{6}$/iu

/** Shown for a peer whose color is not a 6-digit hex value, so no raw wire string reaches a style. */
export const FALLBACK_AWARENESS_COLOR = '#888888'

export const viaName = (value: string) =>
  value.trim().slice(0, MAX_VIA_LENGTH) || undefined

/** A malformed optional wire field degrades to absent instead of hiding the peer. */
function orAbsent<T extends z.ZodType>(schema: T) {
  return z
    .unknown()
    .transform((value) => schema.safeParse(value).data)
    .optional()
}

/** A peer is shown as long as `name` and `color` are valid; a malformed optional field degrades to absent. */
const awarenessUserSchema = z.object({
  name: z.string().max(MAX_AWARENESS_NAME_LENGTH),
  color: z.string().regex(AWARENESS_COLOR),
  kind: orAbsent(z.enum(['agent', 'machine'])),
  via: orAbsent(z.string().transform(viaName)),
  avatar: orAbsent(uuidSchema),
}) satisfies z.ZodType<AwarenessUser>

export function isAwarenessColor(value: unknown): value is string {
  return typeof value === 'string' && AWARENESS_COLOR.test(value)
}

const parsedUsers = new WeakMap<object, AwarenessUser | null>()

/**
 * The normalized user behind a peer's awareness state, or null when it cannot be shown.
 * Parsed once per wire object and shared frozen, since every presence reader asks on each awareness change.
 */
export function parseAwarenessUser(value: unknown): AwarenessUser | null {
  if (typeof value !== 'object' || value === null) return null
  const cached = parsedUsers.get(value)
  if (cached !== undefined) return cached
  const result = awarenessUserSchema.safeParse(value)
  const user = result.success ? Object.freeze(result.data) : null
  parsedUsers.set(value, user)
  return user
}

export function collabColor(user: { color?: unknown }) {
  return isAwarenessColor(user.color) ? user.color : FALLBACK_AWARENESS_COLOR
}

// y-prosemirror only accepts 6-digit hex colors; fixed saturation/lightness
// keeps the white flag text readable.
export function colorForUser(userId: string) {
  let hash = 0
  for (const char of userId) {
    hash = (hash << 5) - hash + (char.codePointAt(0) ?? 0)
  }
  const hue = ((hash % 360) + 360) % 360
  return formatHex({ mode: 'hsl', h: hue, s: 0.7, l: 0.45 })
}

export const SESSION_COLOR = `#${Math.floor(Math.random() * 0xffffff)
  .toString(16)
  .padStart(6, '0')}`

export const ANONYMOUS_AWARENESS_USER: AwarenessUser = {
  name: 'Anonymous',
  color: SESSION_COLOR,
}
