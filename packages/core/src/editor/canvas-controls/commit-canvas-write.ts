// oxlint-disable-next-line react-doctor/no-flush-sync -- a drag write must reach the DOM before the overlay measures it in the same frame
import { flushSync } from 'react-dom'

import { flushLayoutSync } from '#frame/iframe-observer.js'

export function commitCanvasWrite(iframeId: string, write: () => void) {
  commitFramesWrite([iframeId], write)
}

/** Renders `write` and measures each of `iframeIds` before the next paint. */
export function commitFramesWrite(
  iframeIds: readonly string[],
  write: () => void,
) {
  flushSync(write)
  flushSync(() => {
    for (const iframeId of iframeIds) flushLayoutSync(iframeId)
  })
}
