import { throttle } from 'es-toolkit'

import type { JsonObject } from '#protocol'

/** How often a value's edits go to native at most while people keep typing. */
export const VALUE_CHANGE_INTERVAL = 250

/**
 * Sends a value's edits: the first at once, later ones at most every
 * `interval` ms, reading the value only as it goes. `flush` sends a pending
 * edit at once.
 */
export function valueChanges(
  send: (value: JsonObject) => void,
  interval = VALUE_CHANGE_INTERVAL,
) {
  const changed = throttle((read: () => JsonObject) => send(read()), interval)
  return { changed, flush: changed.flush }
}

export type ValueChanges = ReturnType<typeof valueChanges>
