import type { RichTextActivation } from '@rblocks/core/cms'

import {
  CanvasField,
  FullScreenField,
  RichtextChrome,
} from './native-activation.js'

/** Edits canvas fields in place while the surface's richtext target names one. */
export const canvasRichTextActivation: RichTextActivation = {
  Field: CanvasField,
  Chrome: RichtextChrome,
}

/** Keeps the one field of the full screen editor active. */
export const fullScreenRichTextActivation: RichTextActivation = {
  Field: FullScreenField,
  Chrome: RichtextChrome,
}
