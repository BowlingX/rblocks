import { flushSync } from 'react-dom'

import { flushLayoutSync } from '../iframe-observer.js'

export function commitCanvasWrite(iframeId: string, write: () => void) {
  flushSync(write)
  flushSync(() => flushLayoutSync(iframeId))
}
