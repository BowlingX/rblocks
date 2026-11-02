// oxlint-disable-next-line react-doctor/no-flush-sync -- a drag write must reach the DOM before the overlay measures it in the same frame
import { flushSync } from 'react-dom'

import { flushLayoutSync } from '#frame/iframe-observer.js'

export function commitCanvasWrite(iframeId: string, write: () => void) {
  flushSync(write)
  flushSync(() => flushLayoutSync(iframeId))
}
