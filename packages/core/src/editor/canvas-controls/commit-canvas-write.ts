import { flushSync } from 'react-dom'

import { flushLayoutSync } from '../iframe-observer.js'

/**
 * Commit a canvas-layout write and re-measure overlays within the same
 * frame, before paint. The canvas renders through a portal in the parent
 * React root, so the first flush commits the DOM the write produces and the
 * second commits the overlay state measured from it — anything async in
 * between paints fresh canvas layout against a stale overlay rect.
 */
export function commitCanvasWrite(iframeId: string, write: () => void) {
  flushSync(write)
  flushSync(() => flushLayoutSync(iframeId))
}
