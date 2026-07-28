import { formatHex } from 'culori'

export interface AwarenessUser {
  name: string
  color: string
  /** Present when the participant is an agent acting for `name`, not a person. */
  kind?: 'agent'
  /** Display name of the OAuth client the agent connected through. */
  via?: string
}

/**
 * Upper bound on `via` as rendered. Client names come from open dynamic
 * registration, so they are attacker-chosen; capping at the one place the wire
 * value is read keeps every render site safe.
 */
export const MAX_VIA_LENGTH = 48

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
