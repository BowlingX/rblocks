import type { RefObject } from 'react'

import type { RegisteredIframe } from './store.js'

export interface FrameSurface {
  /** The scaled canvas element; null until the canvas mounts. */
  readonly transformedElementRef: RefObject<HTMLElement | null> | null
  readonly iframes: ReadonlyMap<string, RegisteredIframe>
}
