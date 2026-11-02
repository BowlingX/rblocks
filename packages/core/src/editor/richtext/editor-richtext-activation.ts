import type { RichTextActivation } from '#cms'

import { ActiveRichtextChrome } from './active-richtext-chrome.js'
import { CanvasRichTextField } from './canvas-richtext-field.js'

/**
 * In-place rich-text editing on the editor canvas: a field activates when the
 * rich-text editing store targets it in its frame, and shows the bubble and
 * slash menus while active.
 */
export const editorRichTextActivation: RichTextActivation = {
  Field: CanvasRichTextField,
  Chrome: ActiveRichtextChrome,
}
