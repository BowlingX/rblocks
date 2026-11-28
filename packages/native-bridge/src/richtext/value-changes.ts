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
  let pending: (() => JsonObject) | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  const sendPending = () => {
    const read = pending
    pending = null
    if (read) send(read())
  }
  const tick = () => {
    timer = null
    if (!pending) return
    sendPending()
    timer = setTimeout(tick, interval)
  }
  return {
    /** Records an edit, with how to read the value once it is sent. */
    changed(read: () => JsonObject) {
      pending = read
      if (timer) return
      sendPending()
      timer = setTimeout(tick, interval)
    },
    flush() {
      if (timer) clearTimeout(timer)
      timer = null
      sendPending()
    },
  }
}

export type ValueChanges = ReturnType<typeof valueChanges>
